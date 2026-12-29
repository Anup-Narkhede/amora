import { describe, expect, it } from 'vitest';
import { addDays, formatDate, isSameDay, parseDate, todayLocal } from '@/lib/dates';
import { nextNumber } from '@/lib/ids';
import { formatRupees, formatRupeesShort, parsePrice } from '@/lib/money';

describe('parsePrice', () => {
  it.each([
    ['Rs. 1,500', 1500], // B5
    ['₹1,500', 1500],
    ['Rs.500', 500],
    ['1,50,000.50', 150000.5],
    ['1200', 1200],
    [700, 700],
    ['', 0],
    ['free', 0],
    [null, 0],
    [undefined, 0],
    [NaN, 0],
  ])('%j → %d', (input, expected) => expect(parsePrice(input)).toBe(expected));
});

describe('dates', () => {
  it('B9: uses the local date just after midnight in India', () => {
    expect(todayLocal(new Date('2026-11-10T20:30:00Z'))).toBe('2026-11-11');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('formats for display', () => expect(formatDate(new Date(2026, 11, 9))).toBe('Dec 9, 2026'));
  it.each(['', undefined, null, 'not a date'])('parseDate(%j) → null', (value) =>
    expect(parseDate(value)).toBeNull()
  );
  it.each([
    ['2026-12-02', true],
    ['Dec 2, 2026', true],
    ['Dec 2', true],
    ['Dec 29, 2026', false], // the old check matched any date starting "Dec 2"
    ['Dec 2, 2025', false],
    ['', false],
    [undefined, false],
  ])('isSameDay(%j, 2 Dec 2026) → %s', (stored, expected) =>
    expect(isSameDay(stored, '2026-12-02')).toBe(expected)
  );
});

describe('nextNumber (B8)', () => {
  it('starts at 1', () => expect(nextNumber('INV-2026-', [], 3)).toBe('INV-2026-001'));
  it('continues from the highest, not the count', () =>
    expect(nextNumber('INV-2026-', ['INV-2026-007', 'INV-2026-002'], 3)).toBe('INV-2026-008'));
  it('ignores other years, bad values and gaps', () =>
    expect(nextNumber('INV-2027-', ['INV-2026-050', undefined, 'INV-2027-x'], 3)).toBe('INV-2027-001'));
  it('grows past the padding', () => expect(nextNumber('A-', ['A-999'], 3)).toBe('A-1000'));
});

it.each([[1500, '₹1,500'], [150000.5, '₹1,50,000.50'], ['700', '₹700'], [0, '₹0'], ['bad', '₹0']])(
  'formatRupees(%j) → %s', (amount, expected) => expect(formatRupees(amount)).toBe(expected));

it.each([[0, '₹0'], [950, '₹950'], [20000, '₹20K'], [150000, '₹1.5L'], [25000000, '₹2.5Cr']])(
  'formatRupeesShort(%d) → %s', (amount, expected) => expect(formatRupeesShort(amount)).toBe(expected));
