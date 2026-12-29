'use client';

import { CalendarDays, FileText, IndianRupee } from 'lucide-react';
import { useState } from 'react';
import { TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section, StatCard } from '@/components/app/page';
import { InvoiceTable } from '@/features/billing/components/invoice-table';
import { invoicesBetween, totalRevenue } from '@/features/billing/logic';
import { invoiceStore } from '@/features/billing/store';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useCollection } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

export default function ReportsPage() {
  const session = useSession('reports');
  const { data: invoices, loading, error } = useCollection(session?.hospitalId ?? null, invoiceStore);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  if (!session) return <PageLoading />;
  const shown = invoicesBetween(invoices, from, to);
  const today = todayLocal();

  return (
    <Page>
      <PageHeader title="Reports" description="Income from invoices" />
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <TextField label="From" type="date" max={to || undefined} value={from} onChange={setFrom} />
        <TextField label="To" type="date" min={from || undefined} value={to} onChange={setTo} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label={from || to ? 'Income in this period' : 'Total income'} value={formatRupees(totalRevenue(shown))} icon={IndianRupee} />
        <StatCard label="Invoices" value={shown.length} icon={FileText} tone="text-info" />
        <StatCard label="Income today" value={formatRupees(totalRevenue(invoicesBetween(invoices, today, today)))} icon={CalendarDays} tone="text-chart-4" />
      </div>
      <Section title="Invoices">
        <InvoiceTable invoices={shown} loading={loading} error={error} empty="No invoices in this period." />
      </Section>
    </Page>
  );
}
