'use client';

import { Pie, PieChart, Sector } from 'recharts';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { formatRupees } from '@/lib/money';
import { OTHER, type Share } from '../analysis';

/** At most this many slices have their own colour. The rest are grouped as "Other". */
export const MAX_SLICES = 5;

/**
 * A pie chart with the exact figures beside it. `order` lists the names that have a colour. It fixes
 * each name's colour and place, so neither changes when another year is chosen.
 */
export function SharePie({ label, shares, order }: { label: string; shares: Share[]; order: string[] }) {
  if (shares.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">No income in this year.</p>;
  const names = [...order, OTHER];
  const colorOf = (name: string) => (name === OTHER ? 'var(--chart-other)' : `var(--chart-${order.indexOf(name) + 1})`);
  const slices = [...shares]
    .sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))
    .map((share) => ({ ...share, fill: colorOf(share.name) }));

  return (
    <figure aria-label={label} className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
      <ChartContainer config={{}} className="aspect-square h-44 shrink-0" aria-hidden>
        <PieChart accessibilityLayer={false}>
          <ChartTooltip
            content={({ active, payload }) => {
              const share = active ? (payload?.[0]?.payload as Share | undefined) : undefined;
              return share ? (
                <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                  <p className="font-medium">{share.name}</p>
                  <p className="tabular-nums">{formatRupees(share.amount)} ({Math.round(share.percent)}%)</p>
                </div>
              ) : null;
            }}
          />
          <Pie
            data={slices}
            dataKey="amount"
            nameKey="name"
            innerRadius="52%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={false}
            rootTabIndex={-1}
            // A gap in the background colour keeps neighbouring slices apart.
            shape={(props) => <Sector {...props} stroke="var(--card)" strokeWidth={slices.length > 1 ? 2 : 0} />}
          />
        </PieChart>
      </ChartContainer>
      <ul className="flex w-full min-w-0 flex-col gap-2 text-sm">
        {shares.map((share) => (
          <li key={share.name} className="flex items-start gap-2">
            <span aria-hidden className="size-2.5 mt-[0.3rem] shrink-0 rounded-[2px]" style={{ background: colorOf(share.name) }} />
            <span className="min-w-0 flex-1">{share.name}</span>
            <span className="font-medium whitespace-nowrap tabular-nums">{formatRupees(share.amount)}</span>
            <span className="w-10 text-right text-muted-foreground tabular-nums">{share.percent < 1 ? '<1' : Math.round(share.percent)}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
