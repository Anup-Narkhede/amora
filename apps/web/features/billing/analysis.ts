import { MEAL_PREFIX } from './logic';
import { addDays } from '@/lib/dates';
import { invoicesBetween } from './logic';
import type { IncomeEntry } from './types';

export type View = 'month' | 'quarter' | 'year';

export interface DateRange {
  from: string;
  to: string;
}

export interface PeriodResult extends DateRange {
  label: string;
  /** Still running, so both figures only go up to today's date. */
  isCurrent: boolean;
  income: number;
  /** The same dates a year earlier. */
  lastYear: number;
  invoices: number;
}

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
const pad = (value: number) => String(value).padStart(2, '0');

/** The Indian financial year a date falls in, named by its first year: 2026-05-01 → 2026, 2027-03-31 → 2026. */
export function financialYear(isoDate: string): number {
  const [year, month] = isoDate.split('-').map(Number);
  return month >= 4 ? year : year - 1;
}

/** 2026 → "2026–27" */
export const financialYearLabel = (year: number) => `${year}–${pad((year + 1) % 100)}`;

export const financialYearRange = (year: number): DateRange => ({ from: `${year}-04-01`, to: `${year + 1}-03-31` });

/** The same day a year earlier. 29 February becomes 28 February. */
export function yearEarlier(isoDate: string): string {
  const [year, ...rest] = isoDate.split('-');
  const monthDay = rest.join('-');
  return `${Number(year) - 1}-${monthDay === '02-29' ? '02-28' : monthDay}`;
}

/** Percentage change, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

const sumIncome = (entries: IncomeEntry[]) => entries.reduce((sum, entry) => sum + entry.amount, 0);

/** Every financial year from the first income to today, newest first. */
export function yearsWithIncome(entries: IncomeEntry[], today: string): number[] {
  const current = financialYear(today);
  const first = entries.reduce((year, entry) => Math.min(year, financialYear(entry.date)), current);
  return Array.from({ length: current - first + 1 }, (_, index) => current - index);
}

/** Part of a financial year: `count` months starting `offset` months after April. */
function monthsRange(year: number, offset: number, count: number): DateRange {
  const start = (index: number) => {
    const month = index + 3; // January is 0, so April is 3
    return `${year + Math.floor(month / 12)}-${pad((month % 12) + 1)}-01`;
  };
  return { from: start(offset), to: addDays(start(offset + count), -1) };
}

function measure(entries: IncomeEntry[], label: string, range: DateRange, today: string): PeriodResult {
  const isCurrent = range.from <= today && today < range.to;
  const to = isCurrent ? today : range.to;
  const current = invoicesBetween(entries, range.from, to);
  return {
    label,
    ...range,
    isCurrent,
    income: sumIncome(current),
    lastYear: sumIncome(invoicesBetween(entries, yearEarlier(range.from), yearEarlier(to))),
    invoices: current.filter((entry) => entry.isInvoice).length,
  };
}

/**
 * Income for each month or quarter of a financial year, or for every year. Periods that haven't
 * started are left out, because showing them as zero would look like lost income.
 */
export function incomeByPeriod(entries: IncomeEntry[], view: View, year: number, today: string): PeriodResult[] {
  const periods: [string, DateRange][] =
    view === 'month'
      ? MONTHS.map((month, index) => {
          const range = monthsRange(year, index, 1);
          return [`${month} ${range.from.slice(0, 4)}`, range];
        })
      : view === 'quarter'
        ? [0, 1, 2, 3].map((quarter) => [
            `Q${quarter + 1} ${MONTHS[quarter * 3]}–${MONTHS[quarter * 3 + 2]}`,
            monthsRange(year, quarter * 3, 3),
          ])
        : yearsWithIncome(entries, today)
            .reverse()
            .map((item) => [financialYearLabel(item), financialYearRange(item)]);
  return periods
    .filter(([, range]) => range.from <= today)
    .map(([label, range]) => measure(entries, label, range, today));
}

/** One financial year as a whole, up to today if it's still running. */
export const yearSummary = (entries: IncomeEntry[], year: number, today: string) =>
  measure(entries, financialYearLabel(year), financialYearRange(year), today);

export interface Share {
  name: string;
  amount: number;
  percent: number;
}

export const OTHER = 'Other';
const roundPaise = (amount: number) => Math.round(amount * 100) / 100;

function toShares(totals: Map<string, number>): Share[] {
  const sum = [...totals.values()].reduce((total, amount) => total + amount, 0);
  return [...totals]
    .filter(([, amount]) => amount > 0)
    .map(([name, amount]) => ({ name, amount: roundPaise(amount), percent: (amount / sum) * 100 }))
    .sort((a, b) => Number(a.name === OTHER) - Number(b.name === OTHER) || b.amount - a.amount);
}

/**
 * Income for each service. When an invoice's total was changed by hand, for a discount say, its
 * services share the difference, so the parts always add up to what was actually paid.
 */
export function incomeByService(entries: IncomeEntry[]): Share[] {
  const totals = new Map<string, number>();
  const add = (name: string, amount: number) => totals.set(name, (totals.get(name) ?? 0) + amount);
  for (const entry of entries) {
    const items = entry.items;
    const sum = items.reduce((total, item) => total + item.amount, 0);
    if (sum <= 0) add(OTHER, entry.amount);
    else for (const item of items) add(item.description.startsWith(MEAL_PREFIX) ? 'Meals' : item.description, (item.amount / sum) * entry.amount);
  }
  return toShares(totals);
}

/** "UPI" and "UPI / QR" are the same thing. */
export function incomeByPayment(entries: IncomeEntry[]): Share[] {
  const totals = new Map<string, number>();
  for (const { paymentMode, amount } of entries) {
    const name = /^upi/i.test(paymentMode) ? 'UPI' : ['Cash', 'Card', 'Insurance'].includes(paymentMode) ? paymentMode : OTHER;
    totals.set(name, (totals.get(name) ?? 0) + amount);
  }
  return toShares(totals);
}

/** Keeps the named parts and adds the rest together as "Other". */
export function groupOthers(shares: Share[], names: string[]): Share[] {
  const totals = new Map<string, number>();
  for (const { name, amount } of shares) {
    const key = names.includes(name) ? name : OTHER;
    totals.set(key, (totals.get(key) ?? 0) + amount);
  }
  return toShares(totals);
}

/** Round values for a chart's scale, from zero to just above the highest bar: 134400 → 0, 50000, 100000, 150000 */
export function scaleTicks(highest: number): number[] {
  if (highest <= 0) return [0];
  const power = 10 ** Math.floor(Math.log10(highest / 4));
  const step = [1, 2, 5, 10].map((size) => size * power).find((size) => size * 4 >= highest)!;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}
