import { ShieldCheck } from 'lucide-react';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { STATUS_LABEL } from '../logic';
import type { Claim, ClaimStatus } from '../types';

const TONES: Record<ClaimStatus, Tone> = {
  APPROVAL_REQUESTED: 'info',
  APPROVED: 'info',
  READY: 'warning',
  SENT: 'info',
  QUERY: 'warning',
  MARKED_PAID: 'danger',
  SETTLED: 'success',
  REJECTED: 'neutral',
};

export function ClaimStatusBadge({ claim }: { claim: Pick<Claim, 'status' | 'writtenOff'> }) {
  const closedShort = claim.status === 'SETTLED' && claim.writtenOff > 0;
  return (
    <StatusBadge tone={closedShort ? 'neutral' : TONES[claim.status]}>
      {closedShort ? 'Closed short' : STATUS_LABEL[claim.status]}
    </StatusBadge>
  );
}

/** Marks a patient who has insurance. */
export function InsuranceTag({ insurer }: { insurer: string }) {
  return <StatusBadge tone="info"><ShieldCheck aria-hidden /> <span className="sr-only">Insured with </span><span className="max-w-40 truncate" title={insurer}>{insurer}</span></StatusBadge>;
}
