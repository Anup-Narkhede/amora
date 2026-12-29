'use client';

import { IndianRupee, Mail, NotebookPen, Pencil, Phone, Trash2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ClaimStatusBadge } from '@/features/claims/components/claim-badge';
import { CallDialog, CloseDialog, EmailDialog, PaymentDialog, UpdateDialog } from '@/features/claims/components/claim-dialogs';
import { showDate } from '@/features/claims/components/claim-table';
import { daysWaiting, isBeforeBill, isOpen, outstanding, received } from '@/features/claims/logic';
import { claimStore } from '@/features/claims/store';
import type { ClaimDetails, ClaimEvent, ClaimPayment } from '@/features/claims/types';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useAction, useQuery } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const EVENT: Record<ClaimEvent['kind'], { label: string; icon: LucideIcon }> = {
  UPDATE: { label: 'Update', icon: NotebookPen },
  EMAIL: { label: 'Email sent', icon: Mail },
  CALL: { label: 'Call', icon: Phone },
  PAYMENT: { label: 'Payment', icon: IndianRupee },
};

export default function ClaimPage() {
  const id = decodeURIComponent(String(useParams().id));
  const session = useSession('billing');
  const { data: claim, loading, error } = useQuery<ClaimDetails | null>(
    session && [session.hospitalId, 'claims', id],
    () => claimStore.get(id),
    null
  );
  const { run } = useAction();
  const [dialog, setDialog] = useState<'email' | 'call' | 'payment' | 'update' | 'close' | null>(null);
  const [removing, setRemoving] = useState<ClaimPayment | null>(null);

  if (!session || loading) return <PageLoading />;
  if (!claim) {
    return (
      <Page>
        <PageHeader title="Claim not found" description={error}>
          <Button asChild variant="outline"><Link href="/claims">All claims</Link></Button>
        </PageHeader>
      </Page>
    );
  }

  const canEdit = can(session.user, 'billing', 'edit');
  const open = canEdit && isOpen(claim.status);
  const beforeBill = isBeforeBill(claim.status);
  const days = daysWaiting(claim, todayLocal());
  const tds = claim.payments.reduce((sum, payment) => sum + payment.tds, 0);
  const close = () => setDialog(null);
  const facts: [string, string | undefined][] = [
    [beforeBill ? 'Estimated cost' : 'Claimed', formatRupees(claim.claimedAmount)],
    ['Insurer agreed to', claim.approvedAmount === null ? 'Not known yet' : formatRupees(claim.approvedAmount)],
    ['Received', formatRupees(received(claim)) + (tds > 0 ? `, plus ${formatRupees(tds)} TDS` : '')],
    ['Not paid', claim.writtenOff > 0 ? formatRupees(claim.writtenOff) : undefined],
    ['Policy number', claim.policyNo],
    ["Insurer's claim number", claim.insurerRef || 'Not given'],
    ['Invoice', claim.invoiceNo ?? 'No bill yet'],
    ['Sent on', claim.sentOn ? `${showDate(claim.sentOn)}${days !== null ? ` (${days} days)` : ''}` : 'Not sent'],
    ['Next reminder', isOpen(claim.status) && claim.nextFollowUp ? showDate(claim.nextFollowUp) : undefined],
  ];

  return (
    <Page>
      <PageHeader
        title={claim.patientName}
        meta={<ClaimStatusBadge claim={claim} />}
        description={<><span className="font-mono">{claim.claimNo}</span> · {claim.insurer.name}</>}
      >
        <Button asChild variant="outline"><Link href={`/patients/${claim.patientId}`}>Patient record</Link></Button>
        {canEdit && claim.status !== 'SETTLED' && <Button variant="outline" onClick={() => setDialog('update')}><Pencil /> Update</Button>}
        {open && <Button variant="outline" onClick={() => setDialog('call')}><Phone /> Record call</Button>}
        {open && <Button variant={claim.status === 'READY' || beforeBill ? 'default' : 'outline'} onClick={() => setDialog('email')}><Mail /> Email insurer</Button>}
        {open && !beforeBill && claim.status !== 'READY' && <Button onClick={() => setDialog('payment')}><IndianRupee /> Record money</Button>}
      </PageHeader>

      {claim.status === 'MARKED_PAID' && (
        <Alert variant="destructive">
          <AlertDescription>
            {claim.insurer.name} says this is paid, but {formatRupees(outstanding(claim))} hasn&apos;t been recorded here. Ask for the UTR, then check your bank statement.
          </AlertDescription>
        </Alert>
      )}

      <Section
        title={isOpen(claim.status) ? `${formatRupees(outstanding(claim))} ${beforeBill ? 'estimated' : 'still due'}` : 'Claim closed'}
        actions={open && claim.payments.length > 0 && <Button variant="ghost" size="sm" onClick={() => setDialog('close')}>Close without the rest</Button>}
      >
        <dl className="grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-3 lg:grid-cols-4">
          {facts.filter(([, value]) => value).map(([label, value]) => (
            <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-medium break-words">{value}</dd></div>
          ))}
        </dl>
      </Section>

      {claim.payments.length > 0 && (
        <Section title="Money received">
          <DataTable
            label="Money received"
            rows={claim.payments}
            rowKey={(payment) => payment.id}
            empty=""
            columns={[
              { header: 'Bank reference (UTR)', primary: true, cell: (payment) => payment.reference },
              { header: 'Date', cell: (payment) => <span className="whitespace-nowrap">{showDate(payment.date)}</span> },
              { header: 'Amount', align: 'right', cell: (payment) => <span className="font-medium tabular-nums">{formatRupees(payment.amount)}</span> },
              { header: 'TDS', align: 'right', cell: (payment) => <span className="tabular-nums">{formatRupees(payment.tds)}</span> },
              {
                header: 'Actions',
                actions: true,
                cell: (payment) => canEdit && <Button variant="ghost" size="icon-sm" aria-label={`Remove payment ${payment.reference}`} onClick={() => setRemoving(payment)}><Trash2 /></Button>,
              },
            ]}
          />
        </Section>
      )}

      <Section title="History" description={`${claim.followUps} ${claim.followUps === 1 ? 'follow-up' : 'follow-ups'} so far`}>
        <ol className="divide-y">
          {claim.events.map((event) => {
            const { label, icon: Icon } = EVENT[event.kind];
            return (
              <li key={event.id} className="flex gap-3 px-4 py-3 text-sm">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="break-words"><span className="font-medium">{label}:</span> {event.note}</p>
                  <p className="text-xs text-muted-foreground">{event.time} · {event.staffName}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      {dialog === 'email' && <EmailDialog claim={claim} staffName={session.user.staffName} onClose={close} />}
      {dialog === 'call' && <CallDialog claim={claim} onClose={close} />}
      {dialog === 'payment' && <PaymentDialog claim={claim} onClose={close} />}
      {dialog === 'update' && <UpdateDialog claim={claim} onClose={close} />}
      {dialog === 'close' && <CloseDialog claim={claim} onClose={close} />}
      {removing && (
        <ConfirmDialog
          destructive
          title={`Remove ${formatRupees(removing.amount)}?`}
          description="Use this only for a payment entered by mistake. The claim opens again if this had settled it."
          confirmLabel="Remove payment"
          onClose={() => setRemoving(null)}
          onConfirm={() => void run(() => claimStore.removePayment(removing.id), 'Payment removed.')}
        />
      )}
    </Page>
  );
}
