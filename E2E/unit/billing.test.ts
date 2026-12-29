import { describe, expect, it } from 'vitest';
import { buildInvoice, invoicesBetween, priceItems, therapyOptions, totalBilled, totalCollected } from '@/features/billing/logic';
import { gstCsv, gstSummary, splitGst } from '@/features/billing/gst';
import type { Diet, Therapy } from '@/features/ipd/types';
import { patient } from '../fixtures/records';

const NOW = new Date('2026-12-28T20:30:00Z'); // 29 Dec, 2 am in India
const therapy = (overrides: Partial<Therapy> = {}): Therapy => ({
  id: 't1', date: 'Dec 29, 2026', procedure: 'Shirodhara', therapist: 'Anand', price: 'Rs. 1,500', gstRate: 5, sacCode: '9993', status: 'Done', isBilled: false, ...overrides,
});
const care = (therapies: Therapy[] = []) => ({ vitals: [], diets: [], soapNotes: [], therapies });

describe('priceItems', () => {
  const item = (amount: number, gstRate?: number) => ({ description: 'x', amount, gstRate });
  it('adds prices, exempt by default', () =>
    expect(priceItems([item(300), item(1200.5)])).toMatchObject({ subtotal: 1500.5, taxAmount: 0, amount: 1500.5 }));
  it('adds GST to each line at its own rate', () =>
    expect(priceItems([item(1000, 5), item(1000, 18), item(500)])).toMatchObject({ taxAmount: 230, amount: 2730 }));
  it('takes a discount off before GST, shared by price', () => {
    const bill = priceItems([item(1000, 18), item(500)], 300);
    expect(bill.items.map((line) => line.taxable)).toEqual([800, 400]);
    expect(bill).toMatchObject({ discount: 300, taxAmount: 144, amount: 1344 });
  });
  it('never loses a paisa to rounding', () => {
    const bill = priceItems([item(10), item(10), item(10)], 10);
    expect(bill.items.reduce((sum, line) => sum + line.taxable, 0)).toBeCloseTo(20, 10);
    expect(bill.amount).toBe(20);
  });
  it('is zero for no items', () => expect(priceItems([]).amount).toBe(0));
});

describe('buildInvoice', () => {
  const input = { patientName: ' Walk In ', items: [{ description: 'Nasya', amount: 700 }], paymentMode: 'Cash' };
  it('numbers and dates the invoice', () => {
    const first = buildInvoice(input, [], NOW);
    expect(first).toMatchObject({ invoiceNo: 'INV-2026-001', date: '2026-12-29', patientName: 'Walk In', serviceName: 'Nasya', amount: 700 });
    expect(buildInvoice(input, [first], NOW).invoiceNo).toBe('INV-2026-002');
  });
  it('links a registered patient', () =>
    expect(buildInvoice({ ...input, patient: patient() }, [], NOW)).toMatchObject({ patientId: 'pat-1', patientName: 'Ramesh Patil' }));
  it('needs a name, a price and a sensible discount', () => {
    expect(() => buildInvoice({ ...input, patientName: ' ' }, [], NOW)).toThrow('patient');
    expect(() => buildInvoice({ ...input, items: [] }, [], NOW)).toThrow('with a price');
    expect(() => buildInvoice({ ...input, items: [{ description: 'x', amount: 0 }] }, [], NOW)).toThrow('with a price');
    for (const discount of [-1, 700, 900]) expect(() => buildInvoice({ ...input, discount }, [], NOW)).toThrow('discount');
    expect(() => buildInvoice({ ...input, items: [{ description: 'x', amount: 1, gstRate: 7 }] }, [], NOW)).toThrow('GST');
  });
});

describe('therapyOptions', () => {
  it('offers therapies with a readable price', () =>
    expect(therapyOptions(patient(), care([therapy()]))).toMatchObject([{ name: 'Shirodhara', rate: 1500, gstRate: 5, sacCode: '9993', source: 'SCHEDULED_IPD', therapyId: 't1' }]));
  it('B11: skips therapies that are already on an invoice', () =>
    expect(therapyOptions(patient(), care([therapy({ isBilled: true })]))).toEqual([]));
  it('bills charged meals once, but not stopped ones or those for a later day', () => {
    const meal = (id: string, more: Partial<Diet> = {}): Diet => ({
      id, date: 'Dec 29, 2026', servedOn: '2026-12-29', meal: 'Lunch', directives: 'Thali', details: '', note: '', status: 'Delivered', price: 120, gstRate: 5, sacCode: '9963', isBilled: false, ...more,
    });
    const diets = [meal('1'), meal('2', { isBilled: true }), meal('3', { status: 'Stopped' }), meal('4', { servedOn: '2026-12-30' }), meal('5', { price: 0 })];
    expect(therapyOptions(patient(), { ...care(), diets }, '2026-12-29')).toMatchObject([
      { source: 'CHARGED_MEAL', mealId: '1', name: 'Meal: Thali, Lunch, Dec 29, 2026', rate: 120, gstRate: 5, sacCode: '9963' },
      { source: 'DIET_LOG', rate: 0 },
    ]);
  });
  it('returns nothing for a patient without care', () => expect(therapyOptions(patient(), care())).toEqual([]));
});

it('totals: billed counts every bill, collected only the money received', () => {
  const invoice = buildInvoice({ patientName: 'A', items: [{ description: 'x', amount: 0.1 }], paymentMode: 'Cash' }, [], NOW);
  expect(totalBilled([invoice, { ...invoice, amount: 0.2 }])).toBeCloseTo(0.3);
  const insured = { ...invoice, amount: 1000, insuranceAmount: 800, insuranceReceived: 300 };
  expect(totalBilled([insured])).toBe(1000);
  expect(totalCollected([insured])).toBe(500);
  expect(totalCollected([])).toBe(0);
});

it('invoicesBetween includes both days and leaves empty ends open', () => {
  const make = (date: string) => ({ ...buildInvoice({ patientName: 'A', items: [{ description: 'x', amount: 1 }], paymentMode: 'Cash' }, [], NOW), date });
  const all = ['2026-12-01', '2026-12-15', '2026-12-31'].map(make);
  const dates = (from: string, to: string) => invoicesBetween(all, from, to).map((invoice) => invoice.date);
  expect(dates('2026-12-01', '2026-12-15')).toEqual(['2026-12-01', '2026-12-15']);
  expect(dates('2026-12-02', '')).toHaveLength(2);
  expect(dates('', '')).toHaveLength(3);
});

describe('an insured bill', () => {
  const input = { patientName: 'A', items: [{ description: 'x', amount: 1000 }], paymentMode: 'Cash' };
  it('splits between insurer and patient', () => {
    expect(buildInvoice({ ...input, insuranceAmount: 800 }, [], NOW)).toMatchObject({ status: 'INSURANCE', insuranceAmount: 800, paymentMode: 'Cash' });
    expect(buildInvoice({ ...input, insuranceAmount: 1000 }, [], NOW).paymentMode).toBe('Insurance');
    expect(buildInvoice(input, [], NOW)).toMatchObject({ status: 'PAID', insuranceAmount: 0 });
  });
  it('cannot claim more than the bill', () =>
    expect(() => buildInvoice({ ...input, insuranceAmount: 1001 }, [], NOW)).toThrow("can't be more"));
});

describe('the GST report', () => {
  const bill = (patientName: string, items: { description: string; amount: number; gstRate?: number }[], discount = 0) =>
    buildInvoice({ patientName, items, discount, paymentMode: 'Cash' }, [], NOW);
  const invoices = [
    bill('A', [{ description: 'Consultation', amount: 500 }, { description: 'Oil, "special"', amount: 100, gstRate: 5 }]),
    bill('=HYPERLINK("x")', [{ description: 'Spa', amount: 999.99, gstRate: 5 }]),
  ];
  it('groups sales by rate, and its GST equals the bills', () => {
    const rows = gstSummary(invoices);
    expect(rows).toMatchObject([{ gstRate: 0, taxable: 500, cgst: 0, invoices: 1 }, { gstRate: 5, taxable: 1099.99, invoices: 2 }]);
    expect(rows[1].cgst + rows[1].sgst).toBeCloseTo(invoices[0].taxAmount + invoices[1].taxAmount, 10);
  });
  it('splits an odd paisa without losing it', () => expect(splitGst(0.05)).toEqual({ cgst: 0.03, sgst: 0.02 }));
  it('exports safely for a spreadsheet', () => {
    const csv = gstCsv(invoices);
    expect(csv.split('\r\n')).toHaveLength(4);
    expect(csv).toContain('"Oil, ""special"""');
    // A name that looks like a formula must not run when the file is opened.
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
