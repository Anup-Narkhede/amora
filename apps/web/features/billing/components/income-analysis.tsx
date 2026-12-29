'use client';

import { CalendarRange, FileText, IndianRupee, Trophy } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField } from '@/components/app/fields';
import { Section, StatCard } from '@/components/app/page';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { todayLocal } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import {
  financialYear, financialYearLabel, financialYearRange, groupOthers, incomeByPayment, incomeByPeriod, incomeByService,
  OTHER, yearsWithIncome, yearSummary, type PeriodResult, type View,
} from '../analysis';
import { invoicesBetween } from '../logic';
import type { IncomeEntry } from '../types';
import { Change } from './change';
import { IncomeChart } from './income-chart';
import { MAX_SLICES, SharePie } from './share-pie';

const VIEWS: { value: View; label: string; heading: string }[] = [
  { value: 'month', label: 'Monthly', heading: 'Income by month' },
  { value: 'quarter', label: 'Quarterly', heading: 'Income by quarter' },
  { value: 'year', label: 'Yearly', heading: 'Income by financial year' },
];
const PAYMENT_ORDER = ['UPI', 'Cash', 'Card', 'Insurance'];

/**
 * Income over time, growth, and what the income is made of. Years run from April to March. Income is
 * money received, so an insurer's share counts on the day it arrives.
 */
export function IncomeAnalysis({ entries }: { entries: IncomeEntry[] }) {
  const today = todayLocal();
  const [view, setView] = useState<View>('month');
  const [year, setYear] = useState(() => financialYear(today));

  const { heading } = VIEWS.find((item) => item.value === view)!;
  const summary = yearSummary(entries, year, today);
  const periods = incomeByPeriod(entries, view, year, today);
  const best = incomeByPeriod(entries, 'month', year, today).reduce<PeriodResult | null>(
    (top, month) => (month.income > (top?.income ?? 0) ? month : top),
    null
  );
  // Side by side with last year, except by year, where last year is already the bar before.
  const compare = view !== 'year' && periods.some((period) => period.lastYear > 0)
    ? { current: summary.label, previous: financialYearLabel(year - 1) }
    : undefined;

  const range = financialYearRange(year);
  const inYear = invoicesBetween(entries, range.from, range.to);
  // Ranked over all years, so a service keeps its colour when the year changes.
  const topServices = incomeByService(entries).filter((share) => share.name !== OTHER).slice(0, MAX_SLICES).map((share) => share.name);
  const versus = summary.isCurrent ? 'on the same days last year' : 'on the year before';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label="Financial year (April to March)"
          className="w-60"
          value={String(year)}
          onChange={(value) => setYear(Number(value))}
          options={yearsWithIncome(entries, today).map((item) => ({ value: String(item), label: financialYearLabel(item) }))}
        />
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="Group income"
          value={view}
          onValueChange={(value) => value && setView(value as View)}
        >
          {VIEWS.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className="h-9 px-3 pointer-coarse:h-11">{label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={`Income ${summary.label}`}
          value={formatRupees(summary.income)}
          icon={IndianRupee}
          note={<Change current={summary.income} previous={summary.lastYear} suffix={versus} />}
        />
        <StatCard label="Invoices" value={summary.invoices} icon={FileText} tone="text-info" />
        <StatCard
          label="Income per invoice"
          value={formatRupees(summary.invoices > 0 ? Math.round(summary.income / summary.invoices) : 0)}
          icon={CalendarRange}
          tone="text-info"
        />
        <StatCard label="Best month" value={best?.label ?? 'None yet'} icon={Trophy} tone="text-warning" note={best && formatRupees(best.income)} />
      </div>

      <Section title={view === 'year' ? heading : `${heading}, ${summary.label}`} padded>
        <IncomeChart periods={periods} compare={compare} />
        <div className="-mx-4 mt-4 -mb-4 border-t">
          <DataTable
            label={heading}
            rows={[...periods].reverse()}
            rowKey={(period) => period.from}
            empty="No income yet."
            columns={[
              { header: 'Period', primary: true, cell: (period) => <span>{period.label}{period.isCurrent && <span className="font-normal text-muted-foreground"> so far</span>}</span> },
              { header: 'Income', align: 'right', cell: (period) => <span className="font-medium tabular-nums">{formatRupees(period.income)}</span> },
              { header: 'A year earlier', align: 'right', cell: (period) => <span className="tabular-nums">{formatRupees(period.lastYear)}</span> },
              { header: 'Change', cell: (period) => <Change current={period.income} previous={period.lastYear} /> },
              { header: 'Invoices', align: 'right', cell: (period) => <span className="tabular-nums">{period.invoices}</span> },
            ]}
          />
        </div>
        {periods.some((period) => period.isCurrent) && (
          <p className="-mx-4 mt-4 -mb-4 border-t px-4 py-3 text-xs text-muted-foreground">
            “So far” is compared with the same days a year earlier, not the whole period.
          </p>
        )}
      </Section>

      <p className="text-xs text-muted-foreground">
        Income is money received, without GST. Claims waiting for an insurer are added on the day they are paid.
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title={`Income by service, ${summary.label}`} padded>
          <SharePie label={`Pie chart of income by service in ${summary.label}`} shares={groupOthers(incomeByService(inYear), topServices)} order={topServices} />
        </Section>
        <Section title={`Income by payment method, ${summary.label}`} padded>
          <SharePie label={`Pie chart of income by payment method in ${summary.label}`} shares={incomeByPayment(inYear)} order={PAYMENT_ORDER} />
        </Section>
      </div>
    </div>
  );
}
