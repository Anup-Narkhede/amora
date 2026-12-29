import { todayLocal } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId, nextNumber } from '@/lib/ids';
import { parsePrice } from '@/lib/money';
import { MEAL_STOPPED } from '../ipd/logic';
import type { CareRecord } from '../ipd/types';
import type { Patient } from '../patients/types';
import type { Invoice, LineItem, PricedItem, TherapyOption } from './types';

/** GST rates in use. Most hospital treatment is exempt. */
export const GST_RATES = [0, 5, 12, 18, 28, 40];

const roundPaise = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/**
 * Works out a bill. A discount is shared between the lines by price before GST is added, as GST is
 * due on what the patient really pays.
 */
export function priceItems(items: LineItem[], discount = 0) {
  const subtotal = roundPaise(items.reduce((sum, item) => sum + item.amount, 0));
  let discountLeft = roundPaise(discount);
  const priced: PricedItem[] = items.map((item, index) => {
    // The last line takes what rounding left over, so the shares add up exactly.
    const share = index === items.length - 1 ? discountLeft : roundPaise(subtotal > 0 ? (discount * item.amount) / subtotal : 0);
    discountLeft = roundPaise(discountLeft - share);
    const gstRate = item.gstRate ?? 0;
    const taxable = roundPaise(item.amount - share);
    return { ...item, gstRate, sacCode: item.sacCode ?? '', taxable, tax: roundPaise((taxable * gstRate) / 100) };
  });
  const taxAmount = roundPaise(priced.reduce((sum, item) => sum + item.tax, 0));
  return { items: priced, subtotal, discount: roundPaise(discount), taxAmount, amount: roundPaise(subtotal - discount + taxAmount) };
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
  discount?: number;
  /** The part to claim from the patient's insurer. */
  insuranceAmount?: number;
  paymentMode: string;
}

export function buildInvoice(input: InvoiceInput, existing: Pick<Invoice, 'invoiceNo'>[], now: Date = new Date()): Invoice {
  const patientName = input.patient?.fullName || input.patientName.trim();
  if (!patientName) throw new AppError('Please select a patient or enter the patient full name.');
  if (input.items.some((item) => !GST_RATES.includes(item.gstRate ?? 0))) throw new AppError('Choose one of the listed GST rates.');
  const discount = input.discount ?? 0;
  const { subtotal, ...bill } = priceItems(input.items, discount);
  if (!(subtotal > 0)) throw new AppError('Add at least one service with a price.');
  if (discount < 0 || discount >= subtotal) throw new AppError('The discount must be less than the total price.');
  const insuranceAmount = input.insuranceAmount ?? 0;
  if (insuranceAmount < 0 || insuranceAmount > bill.amount) {
    throw new AppError("The insurance part can't be more than the bill.");
  }
  const today = todayLocal(now);
  return {
    id: newId('inv'),
    invoiceNo: nextNumber(`INV-${today.slice(0, 4)}-`, existing.map((invoice) => invoice.invoiceNo), 3),
    patientId: input.patient?.id,
    patientName,
    uhid: input.patient?.uhid,
    serviceName: bill.items.map((item) => item.description).join(' + '),
    ...bill,
    insuranceAmount,
    insuranceReceived: 0,
    insuranceDue: insuranceAmount,
    status: insuranceAmount > 0 ? 'INSURANCE' : 'PAID',
    paymentMode: insuranceAmount === bill.amount ? 'Insurance' : input.paymentMode,
    date: today,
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
      gstRate: therapy.gstRate,
      sacCode: therapy.sacCode,
      source: 'SCHEDULED_IPD',
      therapyId: therapy.id,
      meta: `${therapy.therapist} • ${therapy.date}`,
    }));
  const meals: TherapyOption[] = care.diets.filter((diet) => diet.status !== MEAL_STOPPED).map((diet) => ({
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
