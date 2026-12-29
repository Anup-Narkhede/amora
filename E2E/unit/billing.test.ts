import { describe, expect, it } from 'vitest';
import { buildInvoice, invoicesBetween, invoiceTotal, therapyOptions, totalRevenue } from '@/features/billing/logic';
import type { Therapy } from '@/features/ipd/types';
import { patient } from '../fixtures/records';

const NOW = new Date('2026-12-28T20:30:00Z'); // 29 Dec, 2 am in India
const therapy = (overrides: Partial<Therapy> = {}): Therapy => ({
  id: 't1', date: 'Dec 29, 2026', procedure: 'Shirodhara', therapist: 'Anand', price: 'Rs. 1,500', status: 'Done', isBilled: false, ...overrides,
});
const care = (therapies: Therapy[] = []) => ({ vitals: [], diets: [], soapNotes: [], therapies });

describe('invoiceTotal', () => {
  it('adds the amounts', () => expect(invoiceTotal([{ description: 'a', amount: 300 }, { description: 'b', amount: 1200.5 }])).toBe(1500.5));
  it('is 0 for no items', () => expect(invoiceTotal([])).toBe(0));
});

describe('buildInvoice', () => {
  const input = { patientName: ' Walk In ', items: [{ description: 'Nasya', amount: 700 }], amount: 700, paymentMode: 'Cash' };
  it('numbers and dates the invoice', () => {
    const first = buildInvoice(input, [], NOW);
    expect(first).toMatchObject({ invoiceNo: 'INV-2026-001', date: '2026-12-29', patientName: 'Walk In', serviceName: 'Nasya', amount: 700 });
    expect(buildInvoice(input, [first], NOW).invoiceNo).toBe('INV-2026-002');
  });
  it('links a registered patient', () =>
    expect(buildInvoice({ ...input, patient: patient() }, [], NOW)).toMatchObject({ patientId: 'pat-1', patientName: 'Ramesh Patil' }));
  it('describes an amount entered without items', () =>
    expect(buildInvoice({ ...input, items: [] }, [], NOW).items).toEqual([{ description: 'Clinical & Therapy Charges', amount: 700 }]));
  it('needs a name and a positive amount', () => {
    expect(() => buildInvoice({ ...input, patientName: ' ' }, [], NOW)).toThrow('patient');
    for (const amount of [0, -5, NaN]) expect(() => buildInvoice({ ...input, amount }, [], NOW)).toThrow('positive amount');
  });
});

describe('therapyOptions', () => {
  it('offers therapies with a readable price', () =>
    expect(therapyOptions(patient(), care([therapy()]))).toMatchObject([{ name: 'Shirodhara', rate: 1500, source: 'SCHEDULED_IPD', therapyId: 't1' }]));
  it('B11: skips therapies that are already on an invoice', () =>
    expect(therapyOptions(patient(), care([therapy({ isBilled: true })]))).toEqual([]));
  it('returns nothing for a patient without care', () => expect(therapyOptions(patient(), care())).toEqual([]));
});

it('totalRevenue adds every invoice', () => {
  const invoice = buildInvoice({ patientName: 'A', items: [], amount: 0.1, paymentMode: 'Cash' }, [], NOW);
  expect(totalRevenue([invoice, { ...invoice, amount: 0.2 }])).toBeCloseTo(0.3);
  expect(totalRevenue([])).toBe(0);
});

it('invoicesBetween includes both days and leaves empty ends open', () => {
  const make = (date: string) => ({ ...buildInvoice({ patientName: 'A', items: [], amount: 1, paymentMode: 'Cash' }, [], NOW), date });
  const all = ['2026-12-01', '2026-12-15', '2026-12-31'].map(make);
  const dates = (from: string, to: string) => invoicesBetween(all, from, to).map((invoice) => invoice.date);
  expect(dates('2026-12-01', '2026-12-15')).toEqual(['2026-12-01', '2026-12-15']);
  expect(dates('2026-12-02', '')).toHaveLength(2);
  expect(dates('', '')).toHaveLength(3);
});
