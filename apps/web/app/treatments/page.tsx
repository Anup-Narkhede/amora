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
import { GIVEN_IN, GIVEN_IN_LABELS, type GivenIn, type Treatment } from '@/features/treatments/logic';
import { treatmentStore } from '@/features/treatments/store';
import { useAction, useCollection, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const CATEGORIES = [
  { value: 'Panchakarma', label: 'Panchakarma' },
  { value: 'Consultation', label: 'Consultation and diagnostics' },
  { value: 'Pharmacy', label: 'Pharmacy' },
  { value: 'Therapy', label: 'General therapy' },
];

const PLACES = GIVEN_IN.map((value) => ({ value, label: GIVEN_IN_LABELS[value] }));

export default function TreatmentsPage() {
  const session = useSession('treatments');
  const { data: treatments, loading, error } = useCollection(session?.hospitalId ?? null, treatmentStore);
  const { run, pending } = useAction();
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
            {
              header: 'Where it can be given',
              cell: (item) =>
                canEdit ? (
                  <SelectField
                    label={`Where ${item.treatmentName} can be given`}
                    hideLabel
                    className="w-52"
                    disabled={pending}
                    options={PLACES}
                    value={item.givenIn}
                    onChange={(givenIn) =>
                      void run(
                        () => treatmentStore.update(item.id, { givenIn: givenIn as GivenIn }),
                        (saved) => `${saved.treatmentName}: ${GIVEN_IN_LABELS[saved.givenIn].toLowerCase()}.`
                      )
                    }
                  />
                ) : (
                  GIVEN_IN_LABELS[item.givenIn]
                ),
            },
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
  const { values, bind } = useForm({ treatmentName: '', category: 'Panchakarma', price: '', duration: '45 Mins', description: '', gstRate: '0', sacCode: '', givenIn: 'NOT_SET' });
  return (
    <FormDialog
      title="Add treatment"
      submitLabel="Add treatment"
      onClose={onClose}
      onSubmit={() => save(() => treatmentStore.create({ ...values, gstRate: Number(values.gstRate), givenIn: values.givenIn as GivenIn }), (item) => `${item.treatmentName} added to the price list.`)}
    >
      <TextField label="Name" required {...bind('treatmentName')} />
      <SelectField label="Category" options={CATEGORIES} {...bind('category')} />
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Price (₹)" type="number" min={0} step="0.01" required {...bind('price')} />
        <TextField label="Duration" hint="Like 45 Mins or 1 hour. Fills in when booking." {...bind('duration')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <SelectField label="GST" options={GST_OPTIONS} {...bind('gstRate')} />
        <TextField label="SAC code" hint="Printed on GST bills." {...bind('sacCode')} />
      </div>
      <SelectField label="Where it can be given" options={PLACES} hint="Limits the places offered when booking." {...bind('givenIn')} />
      <TextAreaField label="Description" rows={2} {...bind('description')} />
    </FormDialog>
  );
}
