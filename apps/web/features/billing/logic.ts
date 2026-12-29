import { todayLocal } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId, nextNumber } from '@/lib/ids';
import { parsePrice } from '@/lib/money';
import type { CareRecord } from '../ipd/types';
import type { Patient } from '../patients/types';
import type { Invoice, LineItem, PendingCharge, TherapyOption } from './types';

export function invoiceTotal(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

/** Older invoices store the amount under other names. */
export function normalizeInvoice(raw: any, index = 0): Invoice {
  return {
    ...raw,
    id: raw?.id || raw?.invoiceNo || raw?.invoiceNumber || `inv-old-${index}`,
    invoiceNo: raw?.invoiceNo ?? raw?.invoiceNumber ?? '',
    amount: Number(raw?.amount ?? raw?.grandTotal ?? raw?.total) || 0,
  };
}

export function totalRevenue(invoices: Invoice[]): number {
  return invoices.reduce((sum, invoice) => sum + (Number(invoice.amount) || 0), 0);
}

export interface InvoiceInput {
  patientName: string;
  patient?: Pick<Patient, 'id' | 'fullName' | 'uhid'>;
  items: LineItem[];
  amount: number;
  paymentMode: string;
}

export function buildInvoice(input: InvoiceInput, existing: Invoice[], now: Date = new Date()): Invoice {
  const patientName = input.patient?.fullName || input.patientName.trim();
  if (!patientName) throw new AppError('Please select a patient or enter the patient full name.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new AppError('Please select at least one therapy/service or enter a valid positive amount in ₹.');
  }
  const items =
    input.items.length > 0
      ? input.items
      : [{ description: 'Clinical & Therapy Charges', amount: input.amount }];
  return {
    id: newId('inv'),
    invoiceNo: nextNumber(`INV-${now.getFullYear()}-`, existing.map((invoice) => invoice.invoiceNo), 3),
    patientId: input.patient?.id,
    patientName,
    uhid: input.patient?.uhid,
    serviceName: items.map((item) => item.description).join(' + '),
    items,
    amount: input.amount,
    status: 'PAID',
    paymentMode: input.paymentMode,
    date: todayLocal(now),
  };
}

/** What can be billed from a patient's stay: unbilled therapies (or pending charges) and meals. */
export function therapyOptions(
  patient: Pick<Patient, 'id'>,
  care: CareRecord,
  pendingCharges: PendingCharge[] = []
): TherapyOption[] {
  const therapies: TherapyOption[] = care.therapies
    .filter((therapy) => !therapy.invoiceNo && String(therapy.procedure ?? '').trim())
    .map((therapy) => ({
      id: `ipd-therapy-${patient.id}-${therapy.id}`,
      name: therapy.procedure.trim(),
      rate: parsePrice(therapy.price),
      source: 'SCHEDULED_IPD',
      meta: [therapy.therapist, therapy.date].filter(Boolean).join(' • ') || undefined,
    }));

  const charges: TherapyOption[] =
    care.therapies.length > 0
      ? []
      : pendingCharges
          .map((charge) => ({
            id: `ipd-charge-${patient.id}-${charge.id}`,
            name: String(charge.description ?? '')
              .replace(/^Panchakarma Procedure:\s*/i, '')
              .replace(/\s*\(Therapist:.*\)$/i, '')
              .trim(),
            rate: parsePrice(charge.unitPrice) * Math.max(1, Number(charge.qty) || 1),
            source: 'SCHEDULED_IPD' as const,
          }))
          .filter((option) => option.name);

  const meals: TherapyOption[] = care.diets.map((diet) => {
    const meal = diet.meal || 'Pathya Aahar Meal';
    return {
      id: `ipd-diet-${patient.id}-${diet.id}`,
      name: diet.directives ? `Food / Diet: ${meal} (${diet.directives})` : `Food / Diet: ${meal}`,
      rate: 0,
      source: 'DIET_LOG',
      meta: [diet.status, diet.date].filter(Boolean).join(' • ') || undefined,
    };
  });

  return [...therapies, ...charges, ...meals];
}
