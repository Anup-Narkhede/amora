'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { GST_OPTIONS } from '@/features/billing/components/gst-options';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import type { Treatment } from '@/features/treatments/logic';
import { treatmentStore } from '@/features/treatments/store';
import { useAction, useCollection, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const CATEGORIES = [
  { value: 'Panchakarma', label: 'Panchakarma' },
  { value: 'Consultation', label: 'Consultation and diagnostics' },
  { value: 'Pharmacy', label: 'Pharmacy' },
  { value: 'Therapy', label: 'General therapy' },
];

export default function TreatmentsPage() {
  const session = useSession('treatments');
  const { data: treatments, loading, error } = useCollection(session?.hospitalId ?? null, treatmentStore);
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Treatment | null>(null);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'treatments', 'edit');

  return (
    <Page>
      <PageHeader title="Treatments" description="Services and their prices">
        {canEdit && <Button onClick={() => setAdding(true)}><Plus /> Add treatment</Button>}
      </PageHeader>
      <Section title={`Price list (${treatments.length})`}>
        <DataTable
          label="Treatments"
          rows={treatments}
          rowKey={(item) => item.id}
          loading={loading}
          error={error}
          empty="No treatments yet."
          columns={[
            {
              header: 'Treatment',
              primary: true,
              cell: (item) => (
                <div>
                  {item.treatmentName}
                  {item.description && <div className="text-xs font-normal text-muted-foreground">{item.description}</div>}
                </div>
              ),
            },
            { header: 'Category', cell: (item) => item.category },
            { header: 'Duration', cell: (item) => item.duration },
            { header: 'GST', cell: (item) => (item.gstRate > 0 ? `${item.gstRate}%` : 'Exempt') },
            { header: 'Price', align: 'right', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatRupees(item.price)}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (item) =>
                canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${item.treatmentName}`} onClick={() => setDeleting(item)}><Trash2 /></Button>
                ),
            },
          ]}
        />
      </Section>
      {adding && <AddTreatmentDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete ${deleting.treatmentName}?`}
          description="It's removed from the price list. Past invoices don't change."
          confirmLabel="Delete treatment"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => treatmentStore.remove(deleting.id), `${deleting.treatmentName} deleted.`)}
        />
      )}
    </Page>
  );
}

function AddTreatmentDialog({ onClose }: { onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ treatmentName: '', category: 'Panchakarma', price: '', duration: '45 Mins', description: '', gstRate: '0', sacCode: '' });
  return (
    <FormDialog
      title="Add treatment"
      submitLabel="Add treatment"
      onClose={onClose}
      onSubmit={() => save(() => treatmentStore.create({ ...values, gstRate: Number(values.gstRate) }), (item) => `${item.treatmentName} added to the price list.`)}
    >
      <TextField label="Name" required {...bind('treatmentName')} />
      <SelectField label="Category" options={CATEGORIES} {...bind('category')} />
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Price (₹)" type="number" min={0} step="0.01" required {...bind('price')} />
        <TextField label="Duration" {...bind('duration')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <SelectField label="GST" options={GST_OPTIONS} {...bind('gstRate')} />
        <TextField label="SAC code" hint="Printed on GST bills." {...bind('sacCode')} />
      </div>
      <TextAreaField label="Description" rows={2} {...bind('description')} />
    </FormDialog>
  );
}
