'use client';

import { Pencil, ShieldPlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import type { Patient } from '@/features/patients/types';
import { can } from '@/features/session/logic';
import type { Session } from '@/features/session/types';
import { todayLocal } from '@/lib/dates';
import { useAction, useCollection } from '@/lib/hooks';
import { isOpen } from '../logic';
import { claimStore, insurerStore, policyStore } from '../store';
import { ApprovalDialog } from './claim-dialogs';
import { ClaimTable, showDate } from './claim-table';
import { PolicyDialog } from './policy-dialog';

/** The patient's insurance and claims, on their record. */
export function InsuranceSection({ patient, session }: { patient: Patient; session: Session }) {
  const canClaim = can(session.user, 'billing', 'view');
  const canBill = can(session.user, 'billing', 'edit');
  const canEdit = canBill || can(session.user, 'opd', 'edit');
  const { data: insurers, loading } = useCollection(session.hospitalId, insurerStore);
  const { data: claims } = useCollection(canClaim ? session.hospitalId : null, claimStore);
  const { run } = useAction();
  const [dialog, setDialog] = useState<'policy' | 'approval' | 'remove' | null>(null);

  const { insurance } = patient;
  const own = claims.filter((claim) => claim.patientId === patient.id);
  const hasClaimWithoutBill = own.some((claim) => isOpen(claim.status) && !claim.invoiceNo);
  const expired = Boolean(insurance?.validUntil && insurance.validUntil < todayLocal());

  return (
    <Section
      title="Insurance"
      actions={
        canEdit && (
          <div className="flex flex-wrap gap-2">
            {insurance ? (
              <>
                {canBill && !hasClaimWithoutBill && (
                  <Button variant="outline" size="sm" onClick={() => setDialog('approval')}>Request approval</Button>
                )}
                <Button variant="ghost" size="icon-sm" aria-label="Edit insurance" onClick={() => setDialog('policy')}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Remove insurance" onClick={() => setDialog('remove')}><Trash2 /></Button>
              </>
            ) : (
              <Button variant="outline" size="sm" disabled={loading} onClick={() => setDialog('policy')}><ShieldPlus /> Add insurance</Button>
            )}
          </div>
        )
      }
    >
      {insurance ? (
        <dl className="grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-4">
          <div><dt className="text-muted-foreground">Insurer</dt><dd className="font-medium">{insurance.insurerName}</dd></div>
          <div><dt className="text-muted-foreground">Policy number</dt><dd className="font-medium break-all">{insurance.policyNo}</dd></div>
          <div><dt className="text-muted-foreground">Member number</dt><dd className="break-all">{insurance.memberId || 'Not given'}</dd></div>
          <div>
            <dt className="text-muted-foreground">Valid until</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {insurance.validUntil ? showDate(insurance.validUntil) : 'Not given'}
              {expired && <StatusBadge tone="danger">Expired</StatusBadge>}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="p-6 text-center text-sm text-muted-foreground">No insurance. The patient pays the bill.</p>
      )}
      {own.length > 0 && (
        <div className="border-t">
          <ClaimTable label="Claims for this patient" claims={own} user={session.user} empty="" />
        </div>
      )}
      {dialog === 'policy' && <PolicyDialog patient={patient} insurers={insurers} onClose={() => setDialog(null)} />}
      {dialog === 'approval' && <ApprovalDialog patient={patient} onClose={() => setDialog(null)} />}
      {dialog === 'remove' && (
        <ConfirmDialog
          destructive
          title="Remove insurance?"
          description="Claims already raised stay as they are."
          confirmLabel="Remove insurance"
          onClose={() => setDialog(null)}
          onConfirm={() => void run(() => policyStore.remove(patient.id), 'Insurance removed.')}
        />
      )}
    </Section>
  );
}
