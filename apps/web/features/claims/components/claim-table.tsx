'use client';

import { Mail } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { Button } from '@/components/ui/button';
import { can } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { formatDate, parseDate, todayLocal } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { cn } from '@/lib/utils';
import { daysWaiting, isBeforeBill, isFollowUpDue, isOpen, outstanding, received } from '../logic';
import type { Claim } from '../types';
import { ClaimStatusBadge } from './claim-badge';
import { EmailDialog } from './claim-dialogs';

export const showDate = (isoDate: string) => formatDate(parseDate(`${isoDate}T12:00:00+05:30`)!);

export function ClaimTable({ label, claims, user, loading = false, error, empty }: {
  label: string;
  claims: Claim[];
  user: SessionUser;
  loading?: boolean;
  error?: string;
  empty: string;
}) {
  const today = todayLocal();
  const canEdit = can(user, 'billing', 'edit');
  const [emailing, setEmailing] = useState<Claim | null>(null);
  return (
    <>
      <DataTable
        label={label}
        rows={claims}
        rowKey={(claim) => claim.id}
        loading={loading}
        error={error}
        empty={empty}
        columns={[
          {
            header: 'Patient',
            primary: true,
            cell: (claim) => (
              <div>
                <Link href={`/claims/${claim.id}`} className="underline-offset-4 hover:text-primary hover:underline">{claim.patientName}</Link>
                <div className="font-mono text-xs font-normal whitespace-nowrap text-muted-foreground">{claim.claimNo}</div>
              </div>
            ),
          },
          { header: 'Insurer', cell: (claim) => <span className="max-md:text-right">{claim.insurer.name}</span> },
          { header: 'Stage', cell: (claim) => <ClaimStatusBadge claim={claim} /> },
          {
            header: 'Due',
            align: 'right',
            cell: (claim) => (
              <div className="text-right">
                <span className="font-medium whitespace-nowrap tabular-nums">{formatRupees(isOpen(claim.status) ? outstanding(claim) : received(claim))}</span>
                <div className="text-xs whitespace-nowrap text-muted-foreground">
                  {isBeforeBill(claim.status) ? 'estimate' : isOpen(claim.status) ? 'still due' : 'received'}
                </div>
              </div>
            ),
          },
          {
            header: 'Waiting',
            align: 'right',
            cell: (claim) => {
              const days = daysWaiting(claim, today);
              return <span className="whitespace-nowrap tabular-nums">{days === null ? 'Not sent' : `${days} ${days === 1 ? 'day' : 'days'}`}</span>;
            },
          },
          {
            header: 'Next reminder',
            cell: (claim) => (
              <span className={cn('whitespace-nowrap', isFollowUpDue(claim, today) && 'font-medium text-destructive')}>
                {!isOpen(claim.status) || !claim.nextFollowUp ? 'None' : claim.nextFollowUp === today ? 'Today' : `${showDate(claim.nextFollowUp)}${claim.nextFollowUp < today ? ' (late)' : ''}`}
              </span>
            ),
          },
          {
            header: 'Actions',
            actions: true,
            cell: (claim) =>
              canEdit && isOpen(claim.status) && (
                <Button variant="outline" size="sm" aria-label={`Email about ${claim.patientName}`} onClick={() => setEmailing(claim)}><Mail /> Email</Button>
              ),
          },
        ]}
      />
      {emailing && <EmailDialog claim={emailing} staffName={user.staffName} onClose={() => setEmailing(null)} />}
    </>
  );
}
