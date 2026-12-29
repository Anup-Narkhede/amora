import { describe, expect, it } from 'vitest';
import {
  checkPayment, daysWaiting, isFollowUpDue, mailtoLink, outstanding, owed, reminderEmail, sortByUrgency, summariseInsurers,
} from '@/features/claims/logic';
import type { Claim, ClaimPayment } from '@/features/claims/types';
import { daysBetween } from '@/lib/dates';

const TODAY = '2026-12-29';
const STAR = { id: 'i1', name: 'Star Health', email: 'claims@star.example', phone: '', followUpDays: 7 };
const paid = (amount: number, tds = 0): ClaimPayment => ({ id: `${amount}`, amount, tds, reference: 'UTR1', date: '2026-12-20' });
const claim = (overrides: Partial<Claim> = {}): Claim => ({
  id: 'c1', claimNo: 'CLM-2026-001', insurerRef: '', patientId: 'p', patientName: 'Ramesh Patil', uhid: 'U1', insurer: STAR,
  policyNo: 'POL-9', status: 'SENT', claimedAmount: 50000, approvedAmount: null, writtenOff: 0, payments: [],
  openedOn: '2026-11-20', sentOn: '2026-12-01', nextFollowUp: '2026-12-28', followUps: 0, ...overrides,
});

describe('outstanding', () => {
  it.each([
    ['nothing paid', {}, 50000],
    ['the insurer agreed to less', { approvedAmount: 45000 }, 45000],
    ['part paid, with tax held back', { payments: [paid(20000, 2000)] }, 28000],
    ['paise add up exactly', { claimedAmount: 0.3, payments: [paid(0.1), paid(0.2)] }, 0],
    ['closed', { status: 'SETTLED' as const }, 0],
    ['rejected', { status: 'REJECTED' as const }, 0],
  ])('%s', (_name, overrides, expected) => expect(outstanding(claim(overrides))).toBe(expected));
  it('an estimate waiting for approval is not owed yet', () => {
    expect(owed(claim({ status: 'APPROVAL_REQUESTED' }))).toBe(0);
    expect(owed(claim({ status: 'MARKED_PAID' }))).toBe(50000);
  });
});

describe('follow-ups', () => {
  it.each([
    [{ nextFollowUp: '2026-12-29' }, true],
    [{ nextFollowUp: '2026-12-30' }, false],
    [{ nextFollowUp: undefined }, false],
    [{ status: 'SETTLED' as const }, false],
  ])('%j → due %s', (overrides, expected) => expect(isFollowUpDue(claim(overrides), TODAY)).toBe(expected));
  it('counts waiting days until today, or until it closed', () => {
    expect(daysWaiting(claim(), TODAY)).toBe(28);
    expect(daysWaiting(claim({ closedOn: '2026-12-11' }), TODAY)).toBe(10);
    expect(daysWaiting(claim({ sentOn: undefined }), TODAY)).toBeNull();
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
  });
  it('puts the longest overdue first, then the largest', () => {
    const list = [
      claim({ id: 'later', nextFollowUp: '2026-12-29' }), claim({ id: 'small', claimedAmount: 10 }), claim({ id: 'big' }),
      claim({ id: 'none', nextFollowUp: undefined }),
    ];
    expect(sortByUrgency(list).map((item) => item.id)).toEqual(['big', 'small', 'later', 'none']);
  });
});

describe('checkPayment', () => {
  const payment = { amount: 45000, tds: 5000, reference: 'UTR1', date: TODAY };
  it('settles when money and tax cover the amount due', () => expect(checkPayment(claim(), payment, TODAY)).toEqual({ settles: true }));
  it('keeps the claim open after a part payment', () => expect(checkPayment(claim(), { ...payment, tds: 0 }, TODAY)).toEqual({ settles: false }));
  it.each([
    ['too much', { amount: 50000 }, 'more than the ₹50,000'],
    ['no amount', { amount: 0 }, 'amount that reached'],
    ['no bank reference', { reference: ' ' }, 'UTR'],
    ['a future date', { date: '2026-12-30' }, 'future'],
  ])('rejects %s', (_name, change, message) => expect(() => checkPayment(claim(), { ...payment, ...change }, TODAY)).toThrow(message));
  it('rejects money for a closed claim', () => expect(() => checkPayment(claim({ status: 'SETTLED' }), payment, TODAY)).toThrow('already closed'));
});

it('summariseInsurers shows who owes most and how slowly they pay', () => {
  const other = { ...STAR, id: 'i2', name: 'Other' };
  expect(summariseInsurers([
    claim(), claim({ status: 'SETTLED', closedOn: '2026-12-11' }), claim({ status: 'SETTLED', closedOn: '2026-12-21' }),
    claim({ insurer: other, claimedAmount: 90000 }), claim({ insurer: other, status: 'APPROVED' }),
  ], TODAY)).toEqual([
    { id: 'i2', name: 'Other', openClaims: 2, owed: 90000, averageDays: null },
    { id: 'i1', name: 'Star Health', openClaims: 1, owed: 50000, averageDays: 15 },
  ]);
});

describe('reminderEmail', () => {
  const sender = { hospital: 'Amora', name: 'Dr. V', phone: '98' };
  it('has every number the insurer needs, and how long it has waited', () => {
    const { subject, body } = reminderEmail(claim({ followUps: 2, insurerRef: 'STAR-77', invoiceNo: 'INV-1' }), sender, TODAY);
    expect(subject).toBe('Reminder 3: Claim STAR-77, Ramesh Patil, ₹50,000');
    for (const text of ['POL-9', 'STAR-77', 'CLM-2026-001', 'INV-1', 'Dec 1, 2026, 28 days ago', 'reminder number 3', 'Amora']) expect(body).toContain(text);
  });
  it('asks for proof when the insurer says it has paid', () => {
    const { body } = reminderEmail(claim({ status: 'MARKED_PAID' }), sender, TODAY);
    expect(body).toContain('has not reached our bank account');
    expect(body).toContain('UTR');
  });
  it('is not called a reminder the first time', () => {
    const { subject, body } = reminderEmail(claim({ status: 'READY', sentOn: undefined }), sender, TODAY);
    expect(subject).toMatch(/^Claim CLM/);
    expect(body).not.toMatch(/reminder/i);
  });
  it('mailtoLink keeps symbols and line breaks intact', () => {
    const link = mailtoLink('claims@star.example', { subject: 'A & B', body: 'x\n₹5?' });
    expect(link).toBe('mailto:claims@star.example?subject=A%20%26%20B&body=x%0D%0A%E2%82%B95%3F');
  });
});
