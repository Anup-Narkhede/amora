'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { TextField } from '@/components/app/fields';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { todayLocal } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { gstCsv, gstSummary } from '../gst';
import type { Invoice } from '../types';

function download(name: string, text: string) {
  // The mark at the start tells Excel the file is UTF-8, so ₹ and Indian names show correctly.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

/** A month's sales by GST rate, for the return. */
export function GstReport({ invoices }: { invoices: Invoice[] }) {
  const [month, setMonth] = useState(() => todayLocal().slice(0, 7));
  const inMonth = invoices.filter((invoice) => invoice.date.startsWith(month));
  const rows = gstSummary(inMonth);
  const total = (pick: (row: (typeof rows)[number]) => number) => formatRupees(rows.reduce((sum, row) => sum + pick(row), 0));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <TextField label="Month" type="month" className="w-48" value={month} onChange={(value) => value && setMonth(value)} />
        <Button variant="outline" disabled={inMonth.length === 0} onClick={() => download(`gst-${month}.csv`, gstCsv(inMonth))}>
          <Download /> Download for accountant
        </Button>
      </div>
      <Section title="Sales by GST rate" description={rows.length > 0 ? `Taxable value ${total((row) => row.taxable)}, GST ${total((row) => row.cgst + row.sgst)}` : undefined}>
        <DataTable
          label="Sales by GST rate"
          rows={rows}
          rowKey={(row) => String(row.gstRate)}
          empty="No invoices in this month."
          columns={[
            { header: 'GST rate', primary: true, cell: (row) => (row.gstRate === 0 ? 'Exempt' : `${row.gstRate}%`) },
            { header: 'Invoices', align: 'right', cell: (row) => <span className="tabular-nums">{row.invoices}</span> },
            { header: 'Taxable value', align: 'right', cell: (row) => <span className="tabular-nums">{formatRupees(row.taxable)}</span> },
            { header: 'CGST', align: 'right', cell: (row) => <span className="tabular-nums">{formatRupees(row.cgst)}</span> },
            { header: 'SGST', align: 'right', cell: (row) => <span className="tabular-nums">{formatRupees(row.sgst)}</span> },
          ]}
        />
      </Section>
      <p className="text-xs text-muted-foreground">
        Based on the bill date, including bills an insurer hasn&apos;t paid yet. Ask your accountant which services are exempt before you set rates under Treatments.
      </p>
    </div>
  );
}
