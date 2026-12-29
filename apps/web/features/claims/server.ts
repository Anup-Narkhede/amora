import type { ClaimEventKind, InsurancePolicy, Insurer as InsurerRow, Prisma } from '@prisma/client';
import { z } from 'zod';
import { formatDate, formatTime, todayLocal } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { newId, nextNumber } from '@/lib/ids';
import { formatRupees } from '@/lib/money';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { getPatient } from '../patients/server';
import { checkPayment, isBeforeBill, isOpen, nextReminder, OPEN_STATUSES, outstanding, STATUS_LABEL } from './logic';
import type { Claim, ClaimDetails, Insurer, Policy } from './types';

export interface Actor {
  hospitalId: string;
  staffName: string;
}

// ---- Insurers and policies

const toInsurer = ({ id, name, email, phone, followUpDays }: InsurerRow): Insurer => ({ id, name, email, phone, followUpDays });

export async function listInsurers(db: Db, hospitalId: string): Promise<Insurer[]> {
  return (await db.insurer.findMany({ where: { hospitalId }, orderBy: { name: 'asc' } })).map(toInsurer);
}

export const insurerInput = z.object({
  name: text,
  email: z.union([z.email(), z.literal('')]),
  phone: text,
  followUpDays: z.coerce.number().int().min(1).max(90),
});

function cleanInsurer(input: z.infer<typeof insurerInput>) {
  const name = input.name.trim();
  if (!name) throw new AppError("Enter the insurer's name.");
  return { ...input, name, phone: input.phone.trim() };
}

export async function addInsurer(db: Db, hospitalId: string, input: z.infer<typeof insurerInput>): Promise<Insurer> {
  return toInsurer(await db.insurer.create({ data: { id: newId('ins'), hospitalId, ...cleanInsurer(input) } }));
}

async function requireInsurer(db: Db, hospitalId: string, id: string): Promise<InsurerRow> {
  const row = await db.insurer.findFirst({ where: { id, hospitalId } });
  if (!row) throw notFound('The insurer');
  return row;
}

export async function updateInsurer(db: Db, hospitalId: string, id: string, input: z.infer<typeof insurerInput>) {
  await requireInsurer(db, hospitalId, id);
  return toInsurer(await db.insurer.update({ where: { id }, data: cleanInsurer(input) }));
}

export const toPolicy = (row: InsurancePolicy & { insurer: InsurerRow }): Policy => ({
  insurerId: row.insurerId,
  insurerName: row.insurer.name,
  policyNo: row.policyNo,
  memberId: row.memberId,
  validUntil: row.validUntil ? fromDbDate(row.validUntil) : undefined,
});

export const policyInput = z.object({
  insurerId: text,
  policyNo: text,
  memberId: text,
  validUntil: z.union([isoDate, z.literal('')]),
});

export async function savePolicy(db: Db, hospitalId: string, patientId: string, input: z.infer<typeof policyInput>) {
  const patient = await getPatient(db, hospitalId, patientId);
  await requireInsurer(db, hospitalId, input.insurerId);
  if (!input.policyNo.trim()) throw new AppError('Enter the policy number.');
  const data = {
    insurerId: input.insurerId,
    policyNo: input.policyNo.trim(),
    memberId: input.memberId.trim(),
    validUntil: input.validUntil ? toDbDate(input.validUntil) : null,
  };
  await db.insurancePolicy.upsert({
    where: { patientId: patient.id },
    create: { patientId: patient.id, hospitalId, ...data },
    update: data,
  });
  return getPatient(db, hospitalId, patient.id);
}

/** Claims already raised keep their own copy of the details. */
export async function removePolicy(db: Db, hospitalId: string, patientId: string) {
  const patient = await getPatient(db, hospitalId, patientId);
  await db.insurancePolicy.deleteMany({ where: { patientId: patient.id } });
  return getPatient(db, hospitalId, patient.id);
}

// ---- Claims

const withDetails = {
  patient: true,
  insurer: true,
  invoice: { select: { invoiceNo: true } },
  payments: { orderBy: { date: 'asc' } },
  _count: { select: { events: { where: { kind: { in: ['EMAIL', 'CALL'] } } } } },
} as const satisfies Prisma.ClaimInclude;

const optionalDate = (date: Date | null) => (date ? fromDbDate(date) : undefined);

function toClaim(row: Prisma.ClaimGetPayload<{ include: typeof withDetails }>): Claim {
  return {
    id: row.id,
    claimNo: row.claimNo,
    insurerRef: row.insurerRef,
    patientId: row.patientId,
    patientName: row.patient.fullName,
    uhid: row.patient.uhid,
    insurer: toInsurer(row.insurer),
    policyNo: row.policyNo,
    invoiceNo: row.invoice?.invoiceNo,
    status: row.status,
    claimedAmount: row.claimedAmount.toNumber(),
    approvedAmount: row.approvedAmount?.toNumber() ?? null,
    writtenOff: row.writtenOff.toNumber(),
    payments: row.payments.map((payment) => ({
      id: payment.id,
      amount: payment.amount.toNumber(),
      tds: payment.tds.toNumber(),
      reference: payment.reference,
      date: fromDbDate(payment.date),
    })),
    openedOn: todayLocal(row.createdAt),
    sentOn: optionalDate(row.sentOn),
    nextFollowUp: optionalDate(row.nextFollowUp),
    closedOn: optionalDate(row.closedOn),
    followUps: row._count.events,
  };
}

export async function listClaims(db: Db, hospitalId: string): Promise<Claim[]> {
  return (await db.claim.findMany({ where: { hospitalId }, include: withDetails, ...newestFirst })).map(toClaim);
}

async function requireClaim(db: Db, hospitalId: string, id: string): Promise<Claim> {
  const row = await db.claim.findFirst({ where: { id, hospitalId }, include: withDetails });
  if (!row) throw notFound('The claim');
  return toClaim(row);
}

export async function getClaim(db: Db, hospitalId: string, id: string): Promise<ClaimDetails> {
  const claim = await requireClaim(db, hospitalId, id);
  const events = await db.claimEvent.findMany({ where: { claimId: id }, ...newestFirst });
  return {
    ...claim,
    events: events.map(({ createdAt, claimId: _, ...event }) => ({
      ...event,
      time: `${formatDate(createdAt)}, ${formatTime(createdAt)}`,
    })),
  };
}

const record = (db: Db, actor: Actor, claimId: string, kind: ClaimEventKind, note: string) =>
  db.claimEvent.create({ data: { claimId, kind, note, staffName: actor.staffName } });

async function openClaim(
  db: Db,
  actor: Actor,
  patientId: string,
  data: { status: 'APPROVAL_REQUESTED' | 'READY'; claimedAmount: number; invoiceId?: string; note: string }
): Promise<string> {
  const { hospitalId } = actor;
  const policy = await db.insurancePolicy.findUnique({ where: { patientId }, include: { insurer: true } });
  if (!policy) throw new AppError("Add the patient's insurance before raising a claim.");
  const existing = await db.claim.findMany({ where: { hospitalId }, select: { claimNo: true } });
  const today = todayLocal();
  const { note, ...fields } = data;
  const { id } = await db.claim.create({
    data: {
      id: newId('claim'),
      hospitalId,
      claimNo: nextNumber(`CLM-${today.slice(0, 4)}-`, existing.map((claim) => claim.claimNo), 3),
      patientId,
      insurerId: policy.insurerId,
      policyNo: policy.policyNo,
      // A new bill should go out today; an approval gets the usual wait.
      nextFollowUp: toDbDate(data.status === 'READY' ? today : nextReminder(today, policy.insurer.followUpDays)),
      ...fields,
    },
  });
  await record(db, actor, id, 'UPDATE', note);
  return id;
}

export const claimInput = z.object({ patientId: text, estimate: z.number().positive(), insurerRef: text });

/** Asks the insurer to approve a stay, before there is a bill. */
export async function requestApproval(db: Db, actor: Actor, input: z.infer<typeof claimInput>): Promise<ClaimDetails> {
  const patient = await getPatient(db, actor.hospitalId, input.patientId);
  const waiting = await db.claim.findFirst({
    where: { patientId: patient.id, invoiceId: null, status: { in: OPEN_STATUSES } },
  });
  if (waiting) throw new AppError(`${patient.fullName} already has an open claim without a bill: ${waiting.claimNo}.`);
  const id = await openClaim(db, actor, patient.id, {
    status: 'APPROVAL_REQUESTED',
    claimedAmount: input.estimate,
    note: `Approval requested for ${formatRupees(input.estimate)}.`,
  });
  if (input.insurerRef.trim()) await db.claim.update({ where: { id }, data: { insurerRef: input.insurerRef.trim() } });
  return getClaim(db, actor.hospitalId, id);
}

/** Puts the insured part of a new bill on the patient's waiting claim, or on a new one. */
export async function claimForInvoice(
  db: Db,
  actor: Actor,
  { patientId, invoiceId, invoiceNo, amount }: { patientId: string; invoiceId: string; invoiceNo: string; amount: number }
): Promise<string> {
  const note = `Invoice ${invoiceNo} added. ${formatRupees(amount)} to claim.`;
  const waiting = await db.claim.findFirst({ where: { patientId, invoiceId: null, status: { in: OPEN_STATUSES } } });
  if (!waiting) return openClaim(db, actor, patientId, { status: 'READY', claimedAmount: amount, invoiceId, note });
  const approved = waiting.approvedAmount?.toNumber();
  await db.claim.update({
    where: { id: waiting.id },
    // The approval was for an estimate, so what the insurer will pay for the real bill isn't known yet.
    data: { invoiceId, status: 'READY', claimedAmount: amount, approvedAmount: null, nextFollowUp: toDbDate(todayLocal()) },
  });
  await record(db, actor, waiting.id, 'UPDATE', approved ? `${note} ${formatRupees(approved)} had been approved before.` : note);
  return waiting.id;
}

export const claimChange = z.object({
  status: z.enum(['APPROVAL_REQUESTED', 'APPROVED', 'READY', 'SENT', 'QUERY', 'MARKED_PAID', 'REJECTED']),
  insurerRef: text,
  approvedAmount: z.number().positive().nullable(),
  nextFollowUp: z.union([isoDate, z.literal('')]),
  note: text,
});

/** Moves a claim to another stage. Reopening a rejected claim is allowed, for an appeal. */
export async function updateClaim(db: Db, actor: Actor, id: string, change: z.infer<typeof claimChange>): Promise<ClaimDetails> {
  const claim = await requireClaim(db, actor.hospitalId, id);
  if (claim.status === 'SETTLED') throw new AppError('This claim is already settled.');
  const rejected = change.status === 'REJECTED';
  const note = change.note.trim();
  if (rejected && !note) throw new AppError('Say why the insurer rejected it.');
  if (rejected && claim.payments.length > 0) throw new AppError('Money has been received for this claim. Close it instead.');
  if (!isBeforeBill(change.status) && !rejected && change.approvedAmount !== null) {
    const paid = claim.payments.reduce((sum, payment) => sum + payment.amount + payment.tds, 0);
    if (change.approvedAmount <= paid) throw new AppError('The agreed amount must be more than what has been received. To end the claim, close it.');
  }
  const today = todayLocal();
  const wasSent = Boolean(claim.sentOn) || ['SENT', 'QUERY', 'MARKED_PAID'].includes(change.status);
  await db.claim.update({
    where: { id },
    data: {
      status: change.status,
      insurerRef: change.insurerRef.trim(),
      approvedAmount: change.approvedAmount,
      sentOn: wasSent ? toDbDate(claim.sentOn ?? today) : null,
      nextFollowUp: rejected || !change.nextFollowUp ? null : toDbDate(change.nextFollowUp),
      closedOn: rejected ? toDbDate(today) : null,
    },
  });
  const changes = [
    change.status !== claim.status && `Now: ${STATUS_LABEL[change.status]}.`,
    change.approvedAmount !== null && change.approvedAmount !== claim.approvedAmount && `Insurer agreed to ${formatRupees(change.approvedAmount)}.`,
    note,
  ].filter(Boolean);
  if (changes.length > 0) await record(db, actor, id, 'UPDATE', changes.join(' '));
  return getClaim(db, actor.hospitalId, id);
}

export const followUpInput = z.object({ kind: z.enum(['EMAIL', 'CALL']), note: text, nextFollowUp: isoDate });

/** Records that someone chased the insurer, and when to do it next. */
export async function addFollowUp(db: Db, actor: Actor, id: string, input: z.infer<typeof followUpInput>): Promise<ClaimDetails> {
  const claim = await requireClaim(db, actor.hospitalId, id);
  if (!isOpen(claim.status)) throw new AppError('This claim is closed.');
  const today = todayLocal();
  if (input.nextFollowUp <= today) throw new AppError('Choose a later date for the next reminder.');
  if (input.kind === 'CALL' && !input.note.trim()) throw new AppError('Write down what the insurer said.');
  const sendsBill = claim.status === 'READY' && input.kind === 'EMAIL';
  await db.claim.update({
    where: { id },
    data: {
      nextFollowUp: toDbDate(input.nextFollowUp),
      ...(sendsBill ? { status: 'SENT', sentOn: toDbDate(today) } : {}),
    },
  });
  await record(db, actor, id, input.kind, input.note.trim());
  return getClaim(db, actor.hospitalId, id);
}

export const paymentInput = z.object({ amount: z.number(), tds: z.number(), reference: text, date: isoDate });

export async function addPayment(db: Db, actor: Actor, id: string, input: z.infer<typeof paymentInput>): Promise<ClaimDetails> {
  const claim = await requireClaim(db, actor.hospitalId, id);
  if (isBeforeBill(claim.status)) throw new AppError('Add the bill to this claim before recording money for it.');
  const today = todayLocal();
  const { settles } = checkPayment(claim, input, today);
  const reference = input.reference.trim();
  await db.claimPayment.create({
    data: { id: newId('pay'), claimId: id, amount: input.amount, tds: input.tds, reference, date: toDbDate(input.date) },
  });
  if (settles) {
    await db.claim.update({ where: { id }, data: { status: 'SETTLED', closedOn: toDbDate(input.date), nextFollowUp: null } });
  }
  const tax = input.tds > 0 ? `, with ${formatRupees(input.tds)} TDS held back` : '';
  await record(db, actor, id, 'PAYMENT', `${formatRupees(input.amount)} received${tax}. UTR ${reference}.${settles ? ' Claim settled.' : ''}`);
  return getClaim(db, actor.hospitalId, id);
}

/** Takes back a payment entered by mistake, and reopens the claim if it had settled it. */
export async function removePayment(db: Db, actor: Actor, paymentId: string): Promise<ClaimDetails> {
  const payment = await db.claimPayment.findFirst({ where: { id: paymentId, claim: { hospitalId: actor.hospitalId } } });
  if (!payment) throw notFound('The payment');
  const claim = await requireClaim(db, actor.hospitalId, payment.claimId);
  await db.claimPayment.delete({ where: { id: paymentId } });
  if (claim.status === 'SETTLED') {
    await db.claim.update({
      where: { id: claim.id },
      data: {
        status: 'SENT',
        writtenOff: 0,
        closedOn: null,
        sentOn: toDbDate(claim.sentOn ?? claim.openedOn),
        nextFollowUp: toDbDate(nextReminder(todayLocal(), claim.insurer.followUpDays)),
      },
    });
  }
  await record(db, actor, claim.id, 'UPDATE', `Payment of ${formatRupees(payment.amount.toNumber())} (UTR ${payment.reference}) removed.`);
  return getClaim(db, actor.hospitalId, claim.id);
}

export const closeInput = z.object({ reason: text });

/** Ends a claim the insurer won't pay in full. What's left is written off. */
export async function closeClaim(db: Db, actor: Actor, id: string, reason: string): Promise<ClaimDetails> {
  const claim = await requireClaim(db, actor.hospitalId, id);
  if (!isOpen(claim.status)) throw new AppError('This claim is already closed.');
  if (!reason.trim()) throw new AppError('Say why the rest is being given up.');
  if (claim.payments.length === 0) throw new AppError('Nothing has been received. If the insurer refused, mark the claim as rejected.');
  const left = outstanding(claim);
  await db.claim.update({
    where: { id },
    data: { status: 'SETTLED', writtenOff: left, closedOn: toDbDate(todayLocal()), nextFollowUp: null },
  });
  await record(db, actor, id, 'UPDATE', `Closed with ${formatRupees(left)} not paid. ${reason.trim()}`);
  return getClaim(db, actor.hospitalId, id);
}
