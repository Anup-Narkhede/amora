'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { formatRupees, formatRupeesShort } from '@/lib/money';
import { scaleTicks, type PeriodResult } from '../analysis';
import { Change } from './change';

const CONFIG = {
  income: { color: 'var(--primary)' },
  lastYear: { color: 'var(--chart-other)' },
} satisfies ChartConfig;

/**
 * Income per period. With `compare`, each bar stands beside the same period a year earlier, and the
 * names say which years they are. The table below the chart holds the same figures.
 */
export function IncomeChart({ periods, compare }: { periods: PeriodResult[]; compare?: { current: string; previous: string } }) {
  const ticks = scaleTicks(Math.max(0, ...periods.flatMap((period) => (compare ? [period.income, period.lastYear] : [period.income]))));
  // With few periods, a fixed width keeps each pair of bars together.
  const bar = { radius: [4, 4, 0, 0] as [number, number, number, number], isAnimationActive: false, ...(periods.length <= 6 ? { barSize: 24 } : { maxBarSize: 24 }) };
  return (
    <figure aria-label="Bar chart of income. The table below has the same figures." className="flex flex-col gap-3">
      {compare && (
        <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          {[{ name: compare.previous, ...CONFIG.lastYear }, { name: compare.current, ...CONFIG.income }].map(({ name, color }) => (
            <li key={name} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: color }} />
              {name}
            </li>
          ))}
        </ul>
      )}
      <ChartContainer config={CONFIG} className="aspect-auto h-64 w-full" aria-hidden>
        <BarChart data={periods} barGap={2} barCategoryGap="25%" margin={{ left: 0, right: 4, top: 8, bottom: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={4}
            // "Apr 2026" → "Apr", "Q1 Apr–Jun" → "Q1". The tooltip and table have the full name.
            tickFormatter={(label: string) => label.split(' ')[0]}
          />
          <YAxis width={48} tickLine={false} axisLine={false} ticks={ticks} domain={[0, ticks[ticks.length - 1] || 1]} tickFormatter={formatRupeesShort} />
          <ChartTooltip content={({ active, payload }) => (active && payload?.[0] ? <PeriodTooltip period={payload[0].payload} compare={Boolean(compare)} /> : null)} />
          {compare && <Bar dataKey="lastYear" fill="var(--color-lastYear)" {...bar} />}
          <Bar dataKey="income" fill="var(--color-income)" {...bar} />
        </BarChart>
      </ChartContainer>
    </figure>
  );
}

function PeriodTooltip({ period, compare }: { period: PeriodResult; compare: boolean }) {
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-medium">{period.label}{period.isCurrent && ' (so far)'}</p>
      <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
        <dt className="text-muted-foreground">Income</dt>
        <dd className="text-right font-medium tabular-nums">{formatRupees(period.income)}</dd>
        {compare && (
          <>
            <dt className="text-muted-foreground">A year earlier</dt>
            <dd className="text-right tabular-nums">{formatRupees(period.lastYear)}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Invoices</dt>
        <dd className="text-right tabular-nums">{period.invoices}</dd>
      </dl>
      {compare && <div className="mt-1"><Change current={period.income} previous={period.lastYear} /></div>}
    </div>
  );
}
