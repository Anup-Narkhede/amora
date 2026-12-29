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
  const items = row.items.map(({ description, sacCode, ...item }) => ({
    description,
    sacCode,
    amount: item.amount.toNumber(),
    taxable: item.taxable.toNumber(),
    gstRate: item.gstRate.toNumber(),
    tax: item.tax.toNumber(),
  }));
  return {
    id: row.id,
    invoiceNo: row.invoiceNo,
    patientId: row.patientId ?? undefined,
    patientName: row.patientName,
    uhid: row.uhid ?? undefined,
    serviceName: items.map((item) => item.description).join(' + '),
    items,
    discount: row.discount.toNumber(),
    taxAmount: row.taxAmount.toNumber(),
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
  items: z.array(z.object({ description: text, amount: z.number().min(0), therapyId: text.optional(), mealId: text.optional(), gstRate: z.number().optional(), sacCode: text.optional() })).max(200),
  discount: z.number().min(0).optional().describe('Rupees taken off before GST'),
  insuranceAmount: z.number().optional(),
  paymentMode: text,
});

/**
 * Saves the invoice, marks the therapies and meals on it as billed, and settles the patient's discharge bill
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
  const { items, serviceName: _, insuranceReceived: _received, insuranceDue: _due, date, ...invoice } = buildInvoice(
    { ...input, patient },
    existing
  );
  if (invoice.insuranceAmount > 0 && !patient) throw new AppError('Choose a registered patient to claim from insurance.');
  // Someone else may have billed them since this form was opened.
  const therapyIds = items.flatMap((item) => item.therapyId ?? []);
  const mealIds = items.flatMap((item) => item.mealId ?? []);
  const unbilled = (ids: string[]) => ({ patientId: patient?.id ?? '', invoiceId: null, id: { in: ids } });
  const [therapies, meals] = [await db.therapy.count({ where: unbilled(therapyIds) }), await db.diet.count({ where: unbilled(mealIds) })];
  if (therapies !== therapyIds.length || meals !== mealIds.length) {
    throw new AppError('Something on this bill is already on another invoice. Close this form and open it again.', 409);
  }
  const row = await db.invoice.create({
    data: {
      ...invoice,
      hospitalId,
      date: toDbDate(date),
      items: { create: items.map(({ therapyId: _therapy, mealId: _meal, ...item }, position) => ({ ...item, position })) },
    },
    include: withItems,
  });
  if (!patient) return { invoice: toInvoice(row), settled: false };

  await db.therapy.updateMany({ where: unbilled(therapyIds), data: { invoiceId: row.id } });
  await db.diet.updateMany({ where: unbilled(mealIds), data: { invoiceId: row.id } });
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

/** The share of a bill that isn't GST. GST is collected for the government, so it isn't income. */
const netShare = (amount: number, taxAmount: number) => (amount > 0 ? (amount - taxAmount) / amount : 1);
const roundPaise = (amount: number) => Math.round(amount * 100) / 100;

/** Everything received, without GST: each bill's part paid by the patient, and each payment from an insurer. */
export async function listIncome(db: Db, hospitalId: string): Promise<IncomeEntry[]> {
  const [invoices, payments] = await Promise.all([
    listInvoices(db, hospitalId),
    db.claimPayment.findMany({
      where: { claim: { hospitalId } },
      include: { claim: { select: { invoice: { include: { items: true } } } } },
    }),
  ]);
  return [
    ...invoices.map(({ date, amount, taxAmount, insuranceAmount, items, paymentMode }) => ({
      date,
      amount: roundPaise((amount - insuranceAmount) * netShare(amount, taxAmount)),
      items: items.map(({ description, taxable }) => ({ description, amount: taxable })),
      paymentMode,
      isInvoice: true,
    })),
    ...payments.map(({ date, amount, claim }) => ({
      date: fromDbDate(date),
      amount: roundPaise(
        amount.toNumber() * (claim.invoice ? netShare(claim.invoice.amount.toNumber(), claim.invoice.taxAmount.toNumber()) : 1)
      ),
      items: (claim.invoice?.items ?? []).map((item) => ({ description: item.description, amount: item.taxable.toNumber() })),
      paymentMode: 'Insurance',
      isInvoice: false,
    })),
  ];
}
