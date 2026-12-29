'use client';

import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { Patient } from '@/features/patients/types';
import { useFacility } from '@/features/settings/useFacility';
import { addDays, todayLocal } from '@/lib/dates';
import { useAction, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';
import { mailtoLink, nextReminder, OPEN_STATUSES, outstanding, reminderEmail, STATUS_LABEL } from '../logic';
import { claimStore } from '../store';
import type { Claim, ClaimStatus } from '../types';

export function ApprovalDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ estimate: '', insurerRef: '' });
  return (
    <FormDialog
      title={`Request approval for ${patient.fullName}`}
      description={`Tracks a pre-approval with ${patient.insurance?.insurerName}. The final bill is added to it later.`}
      submitLabel="Track approval"
      onClose={onClose}
      onSubmit={() =>
        save(
          () => claimStore.requestApproval({ patientId: patient.id, estimate: Number(values.estimate), insurerRef: values.insurerRef }),
          (claim) => `Claim ${claim.claimNo} started.`
        )
      }
    >
      <TextField label="Estimated cost (₹)" type="number" min={1} step="0.01" required {...bind('estimate')} />
      <TextField label="Insurer's claim number" hint="If you have it already." {...bind('insurerRef')} />
    </FormDialog>
  );
}

export function EmailDialog({ claim, staffName, onClose }: { claim: Claim; staffName: string; onClose: () => void }) {
  const facility = useFacility();
  const { save } = useAction();
  const today = todayLocal();
  const draft = reminderEmail(claim, { hospital: facility?.hospitalName ?? '', name: staffName, phone: facility?.phone ?? '' }, today);
  const { values, bind } = useForm({
    to: claim.insurer.email,
    ...draft,
    nextFollowUp: nextReminder(today, claim.insurer.followUpDays),
  });
  return (
    <FormDialog
      wide
      title={`Email ${claim.insurer.name}`}
      description="Open it in your email app and send it from there. Then record it here, so the next reminder is set."
      submitLabel="I've sent it"
      onClose={onClose}
      onSubmit={() =>
        save(() => claimStore.addFollowUp(claim.id, { kind: 'EMAIL', note: values.subject, nextFollowUp: values.nextFollowUp }), 'Email recorded.')
      }
      extraActions={() => (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => void navigator.clipboard.writeText(`${values.subject}\n\n${values.body}`).then(() => toast.success('Email copied.'))}
          >
            Copy
          </Button>
          <Button asChild variant="outline">
            <a href={mailtoLink(values.to, values)}><Mail /> Open in email app</a>
          </Button>
        </>
      )}
    >
      {(claim.status === 'READY' || claim.status === 'QUERY') && (
        <Alert>
          <AlertDescription>
            Attach {claim.status === 'READY' ? 'the bill and discharge papers' : 'the details they asked for'} in your email app before you send it.
          </AlertDescription>
        </Alert>
      )}
      <TextField label="To" type="email" hint={claim.insurer.email ? undefined : 'Add this under Insurance claims, Insurers, to fill it in next time.'} {...bind('to')} />
      <TextField label="Subject" required {...bind('subject')} />
      <TextAreaField label="Message" required rows={12} {...bind('body')} />
      <TextField label="Remind me again on" type="date" required min={addDays(today, 1)} className="sm:w-56" {...bind('nextFollowUp')} />
    </FormDialog>
  );
}

export function CallDialog({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const { save } = useAction();
  const today = todayLocal();
  const { values, bind } = useForm({ note: '', nextFollowUp: nextReminder(today, claim.insurer.followUpDays) });
  return (
    <FormDialog
      title={`Record a call with ${claim.insurer.name}`}
      description={claim.insurer.phone ? `Phone: ${claim.insurer.phone}` : undefined}
      submitLabel="Save call"
      onClose={onClose}
      onSubmit={() => save(() => claimStore.addFollowUp(claim.id, { kind: 'CALL', ...values }), 'Call recorded.')}
    >
      <TextAreaField label="What did they say?" required rows={3} placeholder="e.g. Spoke to Anita. Payment is expected on Friday." {...bind('note')} />
      <TextField label="Remind me again on" type="date" required min={addDays(today, 1)} {...bind('nextFollowUp')} />
    </FormDialog>
  );
}

export function PaymentDialog({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const { save } = useAction();
  const today = todayLocal();
  const due = outstanding(claim);
  const { values, bind } = useForm({ amount: '', tds: '', reference: '', date: today });
  const left = Math.round((due - Number(values.amount) - Number(values.tds)) * 100) / 100;
  return (
    <FormDialog
      title="Record money received"
      description={`${formatRupees(due)} is due. Check your bank statement first.`}
      submitLabel="Record payment"
      onClose={onClose}
      onSubmit={() =>
        save(
          () => claimStore.addPayment(claim.id, { ...values, amount: Number(values.amount), tds: Number(values.tds) }),
          (updated) => (updated.status === 'SETTLED' ? `Claim ${updated.claimNo} is settled.` : `Payment recorded. ${formatRupees(outstanding(updated))} is still due.`)
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Amount in your bank (₹)" type="number" min={0} step="0.01" required {...bind('amount')} />
        <TextField label="TDS held back (₹)" type="number" min={0} step="0.01" hint="Tax the insurer deducted, if any." {...bind('tds')} />
        <TextField label="Bank reference (UTR)" required autoComplete="off" {...bind('reference')} />
        <TextField label="Date received" type="date" required max={today} {...bind('date')} />
      </div>
      {Number(values.amount) > 0 && left > 0 && (
        <Alert>
          <AlertDescription>
            {formatRupees(left)} will still be due, so the claim stays open. You can close it afterwards if the insurer won&apos;t pay the rest.
          </AlertDescription>
        </Alert>
      )}
    </FormDialog>
  );
}

export function UpdateDialog({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const { save } = useAction();
  const today = todayLocal();
  const { values, bind } = useForm({
    status: (claim.status === 'REJECTED' ? 'SENT' : claim.status) as string,
    insurerRef: claim.insurerRef,
    approvedAmount: claim.approvedAmount === null ? '' : String(claim.approvedAmount),
    nextFollowUp: claim.nextFollowUp ?? nextReminder(today, claim.insurer.followUpDays),
    note: '',
  });
  const rejected = values.status === 'REJECTED';
  return (
    <FormDialog
      title={`Update claim ${claim.claimNo}`}
      submitLabel="Save update"
      onClose={onClose}
      onSubmit={() =>
        save(
          () =>
            claimStore.update(claim.id, {
              ...values,
              status: values.status as ClaimStatus,
              approvedAmount: values.approvedAmount === '' ? null : Number(values.approvedAmount),
            }),
          'Claim updated.'
        )
      }
    >
      <SelectField
        label="Stage"
        options={[...OPEN_STATUSES, 'REJECTED' as const].map((status) => ({ value: status, label: STATUS_LABEL[status] }))}
        hint={values.status === 'MARKED_PAID' ? 'For when they say it is paid but the money has not reached your bank.' : undefined}
        {...bind('status')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Insurer's claim number" autoComplete="off" {...bind('insurerRef')} />
        <TextField label="Amount they agreed to (₹)" type="number" min={1} step="0.01" hint={`Claimed: ${formatRupees(claim.claimedAmount)}`} {...bind('approvedAmount')} />
      </div>
      <TextAreaField label={rejected ? 'Reason for rejecting' : 'Note'} required={rejected} rows={2} {...bind('note')} />
      {!rejected && <TextField label="Remind me on" type="date" required className="sm:w-56" {...bind('nextFollowUp')} />}
    </FormDialog>
  );
}

export function CloseDialog({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ reason: '' });
  return (
    <FormDialog
      title="Close without the full amount"
      description={`${formatRupees(outstanding(claim))} will be written off, and reminders stop.`}
      submitLabel="Close claim"
      onClose={onClose}
      onSubmit={() => save(() => claimStore.close(claim.id, values.reason), 'Claim closed.')}
    >
      <TextAreaField label="Reason" required rows={2} placeholder="e.g. Room rent above the policy limit was not covered." {...bind('reason')} />
    </FormDialog>
  );
}
