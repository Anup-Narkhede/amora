import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { isHospitalized, isPendingSettlement, shortStatus } from '@/features/patients/logic';
import { cn } from '@/lib/utils';

export type Tone = 'neutral' | 'success' | 'warning' | 'info' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/15 text-warning',
  info: 'bg-info/12 text-info',
  danger: 'bg-destructive/10 text-destructive',
};

export function StatusBadge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <Badge className={cn('h-auto shrink py-0.5', TONES[tone])}>{children}</Badge>;
}

export function CareStatusBadge({ status }: { status: string }) {
  const tone = isHospitalized(status)
    ? 'info'
    : isPendingSettlement(status)
      ? 'warning'
      : status.includes('Settled')
        ? 'success'
        : 'neutral';
  return <StatusBadge tone={tone}>{shortStatus(status)}</StatusBadge>;
}
