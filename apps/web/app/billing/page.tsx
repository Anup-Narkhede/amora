'use client';

import { ChartColumn, IndianRupee, Plus, Printer, ReceiptIndianRupee, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Page, PageHeader, PageLoading, Section, StatCard } from '@/components/app/page';
import { usePrint } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { InvoiceDialog, InvoicePrint } from '@/features/billing/components/invoice-dialog';
import { InvoiceTable } from '@/features/billing/components/invoice-table';
import { totalCollected } from '@/features/billing/logic';
import { invoiceStore } from '@/features/billing/store';
import { isPendingSettlement } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { useCollection } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

export default function BillingPage() {
  const session = useSession('billing');
  const hospitalId = session?.hospitalId ?? null;
  const { data: invoices, loading, error } = useCollection(hospitalId, invoiceStore);
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { print, printArea } = usePrint();
  const [creating, setCreating] = useState(false);
  if (!session) return <PageLoading />;
  const due = patients.filter((patient) => isPendingSettlement(patient.careStatus)).length;

  return (
    <Page>
      <PageHeader title="Billing" description="Invoices and payments">
        {can(session.user, 'reports', 'view') && (
          <Button asChild variant="outline"><Link href="/reports"><ChartColumn /> Growth and analysis</Link></Button>
        )}
        {can(session.user, 'billing', 'edit') && (
          <Button disabled={patientsLoading} onClick={() => setCreating(true)}><Plus /> New invoice</Button>
        )}
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Collected" value={formatRupees(totalCollected(invoices))} icon={IndianRupee} />
        <StatCard
          label="Waiting from insurers"
          value={formatRupees(invoices.reduce((sum, invoice) => sum + invoice.insuranceDue, 0))}
          icon={ShieldCheck}
          tone="text-info"
        />
        <StatCard label="Discharge bills due" value={due} icon={ReceiptIndianRupee} tone="text-warning" />
      </div>
      <Section title={`Invoices (${invoices.length})`}>
        <InvoiceTable
          invoices={invoices}
          loading={loading}
          error={error}
          empty="No invoices yet."
          action={(invoice) => (
            <Button variant="outline" size="sm" onClick={() => print(<InvoicePrint invoice={invoice} />)}><Printer /> Print</Button>
          )}
        />
      </Section>
      {creating && (
        <InvoiceDialog hospitalId={session.hospitalId} patients={patients} print={print} onClose={() => setCreating(false)} />
      )}
      {printArea}
    </Page>
  );
}
