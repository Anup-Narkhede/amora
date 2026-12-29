import { describe, expect, it } from 'vitest';
import {
  financialYear, financialYearLabel, groupOthers, incomeByPayment, incomeByPeriod, incomeByService, percentChange, scaleTicks,
  yearEarlier, yearsWithIncome, yearSummary,
} from '@/features/billing/analysis';
import type { IncomeEntry, LineItem } from '@/features/billing/types';

const TODAY = '2026-12-29';
const invoice = (date: string, amount: number, items: LineItem[] = [], paymentMode = 'Cash', isInvoice = true): IncomeEntry => ({
  date, amount, items, paymentMode, isInvoice,
});

describe('financial years', () => {
  it.each([['2026-04-01', 2026], ['2027-03-31', 2026], ['2026-03-31', 2025], ['2026-12-29', 2026]])(
    'financialYear(%s) → %d', (date, year) => expect(financialYear(date)).toBe(year));
  it('labels, including the turn of a century', () => {
    expect(financialYearLabel(2026)).toBe('2026–27');
    expect(financialYearLabel(2099)).toBe('2099–00');
  });
  it('lists every year back to the first invoice, even empty ones', () => {
    expect(yearsWithIncome([invoice('2024-05-01', 1)], TODAY)).toEqual([2026, 2025, 2024]);
    expect(yearsWithIncome([], TODAY)).toEqual([2026]);
  });
  it('yearEarlier handles 29 February', () => {
    expect(yearEarlier('2028-02-29')).toBe('2027-02-28');
    expect(yearEarlier('2026-12-29')).toBe('2025-12-29');
  });
});

describe('percentChange', () => {
  it.each([[150, 100, 50], [50, 100, -50], [100, 100, 0], [100, 0, null], [0, 0, null]])(
    '(%d, %d) → %j', (current, previous, expected) => expect(percentChange(current, previous)).toBe(expected));
});

describe('incomeByPeriod', () => {
  const invoices = [
    invoice('2026-04-01', 100), invoice('2026-04-30', 50), invoice('2026-05-01', 10),
    invoice('2025-04-15', 75), invoice('2026-12-29', 40), invoice('2025-12-29', 20), invoice('2025-12-30', 999),
  ];
  it('splits months on their first and last day', () => {
    const months = incomeByPeriod(invoices, 'month', 2026, TODAY);
    expect(months[0]).toMatchObject({ label: 'Apr 2026', from: '2026-04-01', to: '2026-04-30', income: 150, lastYear: 75, invoices: 2 });
    expect(months[1]).toMatchObject({ label: 'May 2026', income: 10 });
  });
  it('leaves out months that have not started', () => {
    const months = incomeByPeriod(invoices, 'month', 2026, TODAY);
    expect(months.map((month) => month.label).at(-1)).toBe('Dec 2026');
    expect(incomeByPeriod(invoices, 'month', 2025, TODAY)).toHaveLength(12);
  });
  it('compares a running month with the same days last year', () =>
    expect(incomeByPeriod(invoices, 'month', 2026, TODAY).at(-1)).toMatchObject({ isCurrent: true, income: 40, lastYear: 20 }));
  it('treats a month as finished on its last day', () =>
    expect(incomeByPeriod(invoices, 'month', 2026, '2026-12-31').at(-1)).toMatchObject({ isCurrent: false, lastYear: 1019 }));
  it('groups quarters from April, with the last one in the next calendar year', () => {
    const quarters = incomeByPeriod(invoices, 'quarter', 2025, TODAY);
    expect(quarters.map((quarter) => quarter.label)).toEqual(['Q1 Apr–Jun', 'Q2 Jul–Sep', 'Q3 Oct–Dec', 'Q4 Jan–Mar']);
    expect(quarters[3]).toMatchObject({ from: '2026-01-01', to: '2026-03-31' });
    expect(quarters.map((quarter) => quarter.income)).toEqual([75, 0, 1019, 0]);
  });
  it('covers every year, oldest first', () =>
    expect(incomeByPeriod(invoices, 'year', 2026, TODAY)).toMatchObject([
      { label: '2025–26', income: 1094, lastYear: 0 }, { label: '2026–27', income: 200, lastYear: 95, isCurrent: true },
    ]));
  it('month, quarter and year totals agree', () => {
    const sum = (view: 'month' | 'quarter') => incomeByPeriod(invoices, view, 2025, TODAY).reduce((total, item) => total + item.income, 0);
    expect(sum('month')).toBe(sum('quarter'));
    expect(sum('month')).toBe(yearSummary(invoices, 2025, TODAY).income);
  });
});

describe('income split', () => {
  it('adds each service across invoices, largest first', () =>
    expect(incomeByService([
      invoice('2026-04-01', 400, [{ description: 'Nasya', amount: 100 }, { description: 'Shirodhara', amount: 300 }]),
      invoice('2026-04-02', 100, [{ description: 'Nasya', amount: 100 }]),
    ])).toEqual([{ name: 'Shirodhara', amount: 300, percent: 60 }, { name: 'Nasya', amount: 200, percent: 40 }]));
  it('shares a discount between services, so the parts equal what was paid', () => {
    const shares = incomeByService([invoice('2026-04-01', 90, [{ description: 'A', amount: 100 }, { description: 'B', amount: 50 }])]);
    expect(shares.map((share) => share.amount)).toEqual([60, 30]);
  });
  it('puts an invoice without priced items under Other', () =>
    expect(incomeByService([invoice('2026-04-01', 50, [{ description: 'Meal', amount: 0 }])])).toMatchObject([{ name: 'Other', amount: 50 }]));
  it('counts every meal together', () =>
    expect(incomeByService([invoice('2026-04-01', 300, [{ description: 'Meal: Thali, Lunch, Dec 1', amount: 100 }, { description: 'Meal: Soup, Dinner, Dec 1', amount: 200 }])])).toMatchObject([{ name: 'Meals', amount: 300 }]));
  it('groups small services, with Other last', () => {
    const shares = [{ name: 'A', amount: 10, percent: 0 }, { name: 'B', amount: 30, percent: 0 }, { name: 'C', amount: 60, percent: 0 }];
    expect(groupOthers(shares, ['A'])).toEqual([{ name: 'A', amount: 10, percent: 10 }, { name: 'Other', amount: 90, percent: 90 }]);
  });
  it('counts both UPI names together', () =>
    expect(incomeByPayment([invoice('2026-04-01', 30, [], 'UPI'), invoice('2026-04-01', 30, [], 'UPI / QR'), invoice('2026-04-01', 40)]))
      .toMatchObject([{ name: 'UPI', amount: 60 }, { name: 'Cash', amount: 40 }]));
  it('is empty without invoices', () => {
    expect(incomeByService([])).toEqual([]);
    expect(incomeByPayment([])).toEqual([]);
  });
});

describe('scaleTicks', () => {
  it.each([
    [134400, [0, 50000, 100000, 150000]],
    [100, [0, 50, 100]],
    [900, [0, 500, 1000]],
    [766000, [0, 200000, 400000, 600000, 800000]],
    [0, [0]],
  ])('%d → %j', (highest, expected) => expect(scaleTicks(highest)).toEqual(expected));
  it('always covers the highest value in few, even steps', () => {
    for (let highest = 1; highest < 1e7; highest = highest * 1.7 + 1) {
      const ticks = scaleTicks(highest);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(highest);
      expect(ticks.length).toBeLessThanOrEqual(5);
    }
  });
});

it("an insurer's payment is income on the day it arrives, but not another invoice", () => {
  const entries = [invoice('2026-04-10', 200), invoice('2026-06-20', 800, [{ description: 'Nasya', amount: 1000 }], 'Insurance', false)];
  const months = incomeByPeriod(entries, 'month', 2026, TODAY);
  expect(months[0]).toMatchObject({ income: 200, invoices: 1 });
  expect(months[2]).toMatchObject({ income: 800, invoices: 0 });
  expect(incomeByService(entries)[0]).toMatchObject({ name: 'Nasya', amount: 800 });
  expect(incomeByPayment(entries)[0]).toMatchObject({ name: 'Insurance', amount: 800 });
});
