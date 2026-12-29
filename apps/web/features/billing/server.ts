import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { outstanding, received } from '../claims/logic';
import { claimForInvoice, type Actor } from '../claims/server';
import { getCareRecord } from '../ipd/server';
import { isPendingSettlement } from '../patients/logic';
import { getPatient } from '../patients/server';
import { buildInvoice, therapyOptions } from './logic';
import type { BillableCare, IncomeEntry, Invoice } from './types';

const withItems = {
  items: { orderBy: { position: 'asc' } },
  claim: { include: { payments: true } },
} as const satisfies Prisma.InvoiceInclude;

function insurancePart({ insuranceAmount, claim }: Prisma.InvoiceGetPayload<{ include: typeof withItems }>) {
  const payments = (claim?.payments ?? []).map(({ amount, tds, ...payment }) => ({
    ...payment, amount: amount.toNumber(), tds: tds.toNumber(), date: fromDbDate(payment.date),
  }));
  return {
    insuranceAmount: insuranceAmount.toNumber(),
    insuranceReceived: received({ payments }),
    insuranceDue: claim
      ? outstanding({
          status: claim.status,
          claimedAmount: claim.claimedAmount.toNumber(),
          approvedAmount: claim.approvedAmount?.toNumber() ?? null,
          payments,
        })
      : 0,
    claimId: claim?.id,
  };
}

function toInvoice(row: Prisma.InvoiceGetPayload<{ include: typeof withItems }>): Invoice {
  const items = row.items.map(({ description, amount }) => ({ description, amount: amount.toNumber() }));
  return {
    id: row.id,
    invoiceNo: row.invoiceNo,
    patientId: row.patientId ?? undefined,
    patientName: row.patientName,
    uhid: row.uhid ?? undefined,
    serviceName: items.map((item) => item.description).join(' + '),
    items,
    amount: row.amount.toNumber(),
    ...insurancePart(row),
    status: row.status,
    paymentMode: row.paymentMode,
    date: fromDbDate(row.date),
  };
}

export async function listInvoices(db: Db, hospitalId: string): Promise<Invoice[]> {
  const rows = await db.invoice.findMany({ where: { hospitalId }, include: withItems, ...newestFirst });
  return rows.map(toInvoice);
}

export async function getBillableCare(db: Db, hospitalId: string, patientId: string): Promise<BillableCare> {
  const patient = await getPatient(db, hospitalId, patientId);
  const care = await getCareRecord(db, patient.id);
  return { care, options: therapyOptions(patient, care) };
}

export const invoiceInput = z.object({
  patientId: text.optional(),
  patientName: text,
  items: z.array(z.object({ description: text, amount: z.number().min(0), therapyId: text.optional() })).max(200),
  amount: z.number(),
  insuranceAmount: z.number().optional(),
  paymentMode: text,
});

/**
 * Saves the invoice, marks the therapies on it as billed, and settles the patient's discharge bill
 * if one was due.
 */
export async function addInvoice(
  db: Db,
  actor: Actor,
  { patientId, ...input }: z.infer<typeof invoiceInput>
): Promise<{ invoice: Invoice; settled: boolean }> {
  const { hospitalId } = actor;
  const patient = patientId ? await getPatient(db, hospitalId, patientId) : undefined;
  const existing = await db.invoice.findMany({ where: { hospitalId }, select: { invoiceNo: true } });
  const { items = [], serviceName: _, insuranceReceived: _received, insuranceDue: _due, date, ...invoice } = buildInvoice(
    { ...input, patient },
    existing
  );
  if (invoice.insuranceAmount > 0 && !patient) throw new AppError('Choose a registered patient to claim from insurance.');
  const row = await db.invoice.create({
    data: {
      ...invoice,
      hospitalId,
      date: toDbDate(date),
      items: { create: items.map(({ description, amount }, position) => ({ description, amount, position })) },
    },
    include: withItems,
  });
  if (!patient) return { invoice: toInvoice(row), settled: false };

  await db.therapy.updateMany({
    where: { patientId: patient.id, invoiceId: null, id: { in: items.flatMap((item) => item.therapyId ?? []) } },
    data: { invoiceId: row.id },
  });
  if (invoice.insuranceAmount > 0) {
    await claimForInvoice(db, actor, {
      patientId: patient.id,
      invoiceId: row.id,
      invoiceNo: row.invoiceNo,
      amount: invoice.insuranceAmount,
    });
  }
  // The patient owes nothing more. What the insurer owes is followed up on the claim.
  const settled = isPendingSettlement(patient.careStatus);
  if (settled) await db.patient.update({ where: { id: patient.id }, data: { careStatus: 'SETTLED' } });
  return { invoice: toInvoice(await db.invoice.findUniqueOrThrow({ where: { id: row.id }, include: withItems })), settled };
}

/** Everything received: each bill's part paid by the patient, and each payment from an insurer. */
export async function listIncome(db: Db, hospitalId: string): Promise<IncomeEntry[]> {
  const [invoices, payments] = await Promise.all([
    listInvoices(db, hospitalId),
    db.claimPayment.findMany({
      where: { claim: { hospitalId } },
      include: { claim: { select: { invoice: { include: { items: true } } } } },
    }),
  ]);
  return [
    ...invoices.map(({ date, amount, insuranceAmount, items, paymentMode }) => ({
      date, amount: amount - insuranceAmount, items: items ?? [], paymentMode, isInvoice: true,
    })),
    ...payments.map(({ date, amount, claim }) => ({
      date: fromDbDate(date),
      amount: amount.toNumber(),
      items: (claim.invoice?.items ?? []).map((item) => ({ description: item.description, amount: item.amount.toNumber() })),
      paymentMode: 'Insurance',
      isInvoice: false,
    })),
  ];
}
