import type { ReactNode } from 'react';
import { DataTable } from '@/components/app/data-table';
import { formatRupees } from '@/lib/money';
import type { Invoice } from '../types';

export function InvoiceTable({ invoices, loading, error, empty, action }: {
  invoices: Invoice[];
  loading: boolean;
  error?: string;
  empty: string;
  action?: (invoice: Invoice) => ReactNode;
}) {
  return (
    <DataTable
      label="Invoices"
      rows={invoices}
      rowKey={(invoice) => invoice.id}
      loading={loading}
      error={error}
      empty={empty}
      columns={[
        { header: 'Patient', primary: true, cell: (invoice) => invoice.patientName },
        { header: 'Invoice', cell: (invoice) => <span className="font-mono text-[0.8rem] whitespace-nowrap">{invoice.invoiceNo}</span> },
        { header: 'For', cell: (invoice) => <span className="max-md:text-right">{invoice.serviceName}</span> },
        { header: 'Date', cell: (invoice) => <span className="whitespace-nowrap tabular-nums">{invoice.date}</span> },
        { header: 'Paid by', cell: (invoice) => invoice.paymentMode },
        { header: 'Amount', align: 'right', cell: (invoice) => <span className="font-medium whitespace-nowrap tabular-nums">{formatRupees(invoice.amount)}</span> },
        ...(action ? [{ header: 'Actions', actions: true, cell: action }] : []),
      ]}
    />
  );
}
