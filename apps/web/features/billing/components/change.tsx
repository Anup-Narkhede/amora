import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { percentChange } from '../analysis';

/** Growth or decline, shown with an arrow and words as well as colour. */
export function Change({ current, previous, suffix }: { current: number; previous: number; suffix?: string }) {
  const change = percentChange(current, previous);
  if (change === null) return <span className="text-muted-foreground">Nothing to compare yet</span>;
  const rounded = Math.round(change);
  const Icon = rounded > 0 ? TrendingUp : rounded < 0 ? TrendingDown : Minus;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <span className={cn('inline-flex items-center gap-1 font-medium whitespace-nowrap tabular-nums', rounded > 0 && 'text-success', rounded < 0 && 'text-destructive')}>
        <Icon aria-hidden className="size-3.5" />
        {rounded === 0 ? 'No change' : `${rounded > 0 ? 'Up' : 'Down'} ${Math.abs(rounded)}%`}
      </span>
      {suffix}
    </span>
  );
}
