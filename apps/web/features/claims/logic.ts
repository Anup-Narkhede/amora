import { addDays, daysBetween, formatDate, parseDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import type { Claim, ClaimStatus } from './types';

export const STATUS_LABEL: Record<ClaimStatus, string> = {
  APPROVAL_REQUESTED: 'Approval requested',
  APPROVED: 'Approved',
  READY: 'Ready to send',
  SENT: 'Sent, waiting',
  QUERY: 'Insurer needs details',
  MARKED_PAID: 'Insurer says paid',
  SETTLED: 'Settled',
  REJECTED: 'Rejected',
};

/** The stages someone can choose. A claim becomes settled by recording money, or by closing it. */
export const OPEN_STATUSES: ClaimStatus[] = ['APPROVAL_REQUESTED', 'APPROVED', 'READY', 'SENT', 'QUERY', 'MARKED_PAID'];

export const isOpen = (status: ClaimStatus) => OPEN_STATUSES.includes(status);
/** Before the bill: the amount is still an estimate, so nothing is owed yet. */
export const isBeforeBill = (status: ClaimStatus) => status === 'APPROVAL_REQUESTED' || status === 'APPROVED';

type Amounts = Pick<Claim, 'status' | 'claimedAmount' | 'approvedAmount' | 'payments'>;
const roundPaise = (amount: number) => Math.round(amount * 100) / 100;

export const received = (claim: Pick<Claim, 'payments'>) =>
  roundPaise(claim.payments.reduce((sum, payment) => sum + payment.amount, 0));

/** What the insurer still has to pay: the agreed amount, or else the claimed one, less money and tax so far. */
export function outstanding(claim: Amounts): number {
  if (!isOpen(claim.status)) return 0;
  const settled = claim.payments.reduce((sum, payment) => sum + payment.amount + payment.tds, 0);
  return Math.max(0, roundPaise((claim.approvedAmount ?? claim.claimedAmount) - settled));
}

/** Money owed now. Estimates awaiting approval don't count. */
export const owed = (claim: Amounts) => (isBeforeBill(claim.status) ? 0 : outstanding(claim));

export const isFollowUpDue = (claim: Pick<Claim, 'status' | 'nextFollowUp'>, today: string) =>
  isOpen(claim.status) && Boolean(claim.nextFollowUp && claim.nextFollowUp <= today);

/** Days since the bill went to the insurer, until it was closed or today. Null if it hasn't been sent. */
export const daysWaiting = (claim: Pick<Claim, 'sentOn' | 'closedOn'>, today: string) =>
  claim.sentOn ? Math.max(0, daysBetween(claim.sentOn, claim.closedOn ?? today)) : null;

/** Most urgent first: longest overdue reminders, then the largest amounts. */
export function sortByUrgency(claims: Claim[]): Claim[] {
  return [...claims].sort(
    (a, b) => (a.nextFollowUp ?? '9999').localeCompare(b.nextFollowUp ?? '9999') || outstanding(b) - outstanding(a)
  );
}

export const nextReminder = (today: string, followUpDays: number) => addDays(today, Math.max(1, followUpDays));

export interface PaymentInput {
  amount: number;
  tds: number;
  reference: string;
  date: string;
}

/** Checks a payment against the claim, and says whether it settles it. */
export function checkPayment(claim: Amounts, payment: PaymentInput, today: string): { settles: boolean } {
  if (!isOpen(claim.status)) throw new AppError('This claim is already closed.');
  if (!(payment.amount > 0) || payment.tds < 0) throw new AppError('Enter the amount that reached your bank.');
  if (!payment.reference.trim()) throw new AppError('Enter the bank reference (UTR), so the payment can be traced.');
  if (payment.date > today) throw new AppError("The payment date can't be in the future.");
  const total = roundPaise(payment.amount + payment.tds);
  const due = outstanding(claim);
  if (total > due) {
    throw new AppError(`That is more than the ${formatRupees(due)} still due. If the insurer agreed to pay more, update the agreed amount first.`);
  }
  return { settles: total === due };
}

export interface InsurerSummary {
  id: string;
  name: string;
  openClaims: number;
  owed: number;
  /** Average days from sending the bill to settling it. Null until one has settled. */
  averageDays: number | null;
}

/** What each insurer owes and how long it takes to pay, largest debt first. */
export function summariseInsurers(claims: Claim[], today: string): InsurerSummary[] {
  const groups = new Map<string, Claim[]>();
  for (const claim of claims) groups.set(claim.insurer.id, [...(groups.get(claim.insurer.id) ?? []), claim]);
  return [...groups.values()]
    .map((group) => {
      const waits = group.filter((claim) => claim.status === 'SETTLED').flatMap((claim) => daysWaiting(claim, today) ?? []);
      return {
        id: group[0].insurer.id,
        name: group[0].insurer.name,
        openClaims: group.filter((claim) => isOpen(claim.status)).length,
        owed: roundPaise(group.reduce((sum, claim) => sum + owed(claim), 0)),
        averageDays: waits.length > 0 ? Math.round(waits.reduce((sum, days) => sum + days, 0) / waits.length) : null,
      };
    })
    .sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
}

const longDate = (isoDate: string) => formatDate(parseDate(`${isoDate}T12:00:00+05:30`)!);

/** A reminder for the insurer, worded for the claim's stage and how often it has been chased. */
export function reminderEmail(
  claim: Claim,
  sender: { hospital: string; name: string; phone: string },
  today: string
): { subject: string; body: string } {
  const amount = formatRupees(outstanding(claim));
  const reference = claim.insurerRef || claim.claimNo;
  const days = daysWaiting(claim, today);
  const count = claim.followUps + 1;
  const ask: Record<string, string> = {
    APPROVAL_REQUESTED: `Please confirm the approval of ${amount} for this patient's treatment. The patient's care depends on it.`,
    APPROVED: 'Please send us the written approval, if you have not done so already.',
    READY: `Please find our claim for ${amount}. The bill and discharge papers are attached.`,
    SENT: `We have not yet received the payment of ${amount}. Please tell us its status and the date we can expect it.`,
    QUERY: 'Please find attached the details you asked for. Kindly continue processing the claim.',
    MARKED_PAID: `You told us this claim has been paid, but ${amount} has not reached our bank account. Please send the bank reference (UTR), the payment date, and the account it was sent to, so that we can trace it.`,
  };
  const history =
    claim.sentOn && claim.status !== 'READY'
      ? `The claim was sent on ${longDate(claim.sentOn)}${days ? `, ${days} ${days === 1 ? 'day' : 'days'} ago` : ''}.${
          claim.followUps > 0 ? ` This is reminder number ${count}.` : ''
        }`
      : '';
  const details = [
    `Patient: ${claim.patientName}`,
    `Policy number: ${claim.policyNo}`,
    claim.insurerRef && `Your claim number: ${claim.insurerRef}`,
    `Our claim number: ${claim.claimNo}`,
    claim.invoiceNo && `Our invoice: ${claim.invoiceNo}`,
    `Amount due: ${amount}`,
  ];
  return {
    subject: `${claim.followUps > 0 ? `Reminder ${count}: ` : ''}Claim ${reference}, ${claim.patientName}, ${amount}`,
    body: [
      `Dear ${claim.insurer.name} claims team,`,
      ask[claim.status] ?? '',
      details.filter(Boolean).join('\n'),
      history,
      `Please reply with an update.`,
      [`Regards,`, sender.name, sender.hospital, sender.phone].filter(Boolean).join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}

export const mailtoLink = (to: string, { subject, body }: { subject: string; body: string }) =>
  `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
