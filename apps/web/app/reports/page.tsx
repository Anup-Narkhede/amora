'use client';

import { FileText, IndianRupee } from 'lucide-react';
import { useState } from 'react';
import { TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section, StatCard } from '@/components/app/page';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { IncomeAnalysis } from '@/features/billing/components/income-analysis';
import { InvoiceTable } from '@/features/billing/components/invoice-table';
import { invoicesBetween, totalRevenue } from '@/features/billing/logic';
import { invoiceStore } from '@/features/billing/store';
import type { Invoice } from '@/features/billing/types';
import { useSession } from '@/features/session/useSession';
import { useCollection } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

export default function ReportsPage() {
  const session = useSession('reports');
  const { data: invoices, loading, error } = useCollection(session?.hospitalId ?? null, invoiceStore);
  if (!session || loading) return <PageLoading />;

  return (
    <Page>
      <PageHeader title="Reports" description="How the business is growing, and where the income comes from" />
      {error ? (
        <p role="alert" className="text-sm text-destructive">{error}</p>
      ) : (
        <Tabs defaultValue="analysis" className="gap-6">
          <TabsList>
            <TabsTrigger value="analysis">Growth and analysis</TabsTrigger>
            <TabsTrigger value="invoices">Invoices by date</TabsTrigger>
          </TabsList>
          <TabsContent value="analysis"><IncomeAnalysis invoices={invoices} /></TabsContent>
          <TabsContent value="invoices"><InvoicesByDate invoices={invoices} /></TabsContent>
        </Tabs>
      )}
    </Page>
  );
}

function InvoicesByDate({ invoices }: { invoices: Invoice[] }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const shown = invoicesBetween(invoices, from, to);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <TextField label="From" type="date" max={to || undefined} value={from} onChange={setFrom} />
        <TextField label="To" type="date" min={from || undefined} value={to} onChange={setTo} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <StatCard label={from || to ? 'Income in this period' : 'Total income'} value={formatRupees(totalRevenue(shown))} icon={IndianRupee} />
        <StatCard label="Invoices" value={shown.length} icon={FileText} tone="text-info" />
      </div>
      <Section title="Invoices">
        <InvoiceTable invoices={shown} loading={false} empty="No invoices in this period." />
      </Section>
    </div>
  );
}
