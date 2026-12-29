import { todayLocal } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId, nextNumber } from '@/lib/ids';
import { parsePrice } from '@/lib/money';
import type { CareRecord } from '../ipd/types';
import type { Patient } from '../patients/types';
import type { Invoice, LineItem, TherapyOption } from './types';

export function invoiceTotal(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

/** The total of all bills, paid or not. */
export const totalBilled = (invoices: Pick<Invoice, 'amount'>[]) => invoices.reduce((sum, invoice) => sum + invoice.amount, 0);

/** Money actually received: what patients paid, and what insurers have sent so far. */
export const totalCollected = (invoices: Invoice[]) =>
  invoices.reduce((sum, invoice) => sum + invoice.amount - invoice.insuranceAmount + invoice.insuranceReceived, 0);

export interface InvoiceInput {
  patientName: string;
  patient?: Pick<Patient, 'id' | 'fullName' | 'uhid'>;
  items: LineItem[];
  amount: number;
  /** The part to claim from the patient's insurer. */
  insuranceAmount?: number;
  paymentMode: string;
}

export function buildInvoice(input: InvoiceInput, existing: Pick<Invoice, 'invoiceNo'>[], now: Date = new Date()): Invoice {
  const patientName = input.patient?.fullName || input.patientName.trim();
  if (!patientName) throw new AppError('Please select a patient or enter the patient full name.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new AppError('Please select at least one therapy/service or enter a valid positive amount in ₹.');
  }
  const insuranceAmount = input.insuranceAmount ?? 0;
  if (insuranceAmount < 0 || insuranceAmount > input.amount) {
    throw new AppError("The insurance part can't be more than the bill.");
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
    insuranceAmount,
    insuranceReceived: 0,
    insuranceDue: insuranceAmount,
    status: insuranceAmount > 0 ? 'INSURANCE' : 'PAID',
    paymentMode: insuranceAmount === input.amount ? 'Insurance' : input.paymentMode,
    date: todayLocal(now),
  };
}

/** What can be billed from a patient's stay: therapies not yet on an invoice, and meals. */
export function therapyOptions(patient: Pick<Patient, 'id'>, care: CareRecord): TherapyOption[] {
  const therapies: TherapyOption[] = care.therapies
    .filter((therapy) => !therapy.isBilled)
    .map((therapy) => ({
      id: `ipd-therapy-${patient.id}-${therapy.id}`,
      name: therapy.procedure,
      rate: parsePrice(therapy.price),
      source: 'SCHEDULED_IPD',
      therapyId: therapy.id,
      meta: `${therapy.therapist} • ${therapy.date}`,
    }));
  const meals: TherapyOption[] = care.diets.map((diet) => ({
    id: `ipd-diet-${patient.id}-${diet.id}`,
    name: `Food / Diet: ${diet.meal} (${diet.directives})`,
    rate: 0,
    source: 'DIET_LOG',
    meta: `${diet.status} • ${diet.date}`,
  }));
  return [...therapies, ...meals];
}

/** Invoices dated from one day to another, both included. An empty end is open. */
export function invoicesBetween<T extends { date: string }>(invoices: T[], from: string, to: string): T[] {
  return invoices.filter((invoice) => (!from || invoice.date >= from) && (!to || invoice.date <= to));
}
