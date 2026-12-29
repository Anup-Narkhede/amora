import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { getCareRecord } from '../ipd/server';
import { isPendingSettlement } from '../patients/logic';
import { getPatient } from '../patients/server';
import { buildInvoice, therapyOptions } from './logic';
import type { BillableCare, Invoice } from './types';

const withItems = { items: { orderBy: { position: 'asc' } } } as const satisfies Prisma.InvoiceInclude;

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
  paymentMode: text,
});

/**
 * Saves the invoice, marks the therapies on it as billed, and settles the patient's discharge bill
 * if one was due.
 */
export async function addInvoice(
  db: Db,
  hospitalId: string,
  { patientId, ...input }: z.infer<typeof invoiceInput>
): Promise<{ invoice: Invoice; settled: boolean }> {
  const patient = patientId ? await getPatient(db, hospitalId, patientId) : undefined;
  const existing = await db.invoice.findMany({ where: { hospitalId }, select: { invoiceNo: true } });
  const { items = [], serviceName: _, date, ...invoice } = buildInvoice({ ...input, patient }, existing);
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
  const settled = isPendingSettlement(patient.careStatus);
  if (settled) await db.patient.update({ where: { id: patient.id }, data: { careStatus: 'SETTLED' } });
  return { invoice: toInvoice(row), settled };
}
