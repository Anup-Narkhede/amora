'use client';

import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { defaultExpiryDate, newBatchCode } from '@/features/inventory/logic';
import { inventoryStore } from '@/features/inventory/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useAction, useCollection, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const CATEGORIES = ['Taila / Oil', 'Vati / Tablet', 'Churna / Powder', 'Asava / Arishta', 'Kwath / Decoction'];
const UNITS = ['Liters', 'Tablets', 'Bottles', 'Packs (Grams)'];

export default function InventoryPage() {
  const session = useSession('inventory');
  const { data: items, loading, error } = useCollection(session?.hospitalId ?? null, inventoryStore);
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'inventory', 'edit');
  const low = items.filter((item) => item.stockQuantity <= item.reorderLevel).length;
  const today = todayLocal();
  const adjust = (id: string, delta: number) => void run(() => inventoryStore.update(id, { delta }));

  return (
    <Page>
      <PageHeader title="Inventory" description={low > 0 ? `${low} running low` : 'Medicines and oils in stock'}>
        {canEdit && <Button onClick={() => setAdding(true)}><Plus /> Add medicine</Button>}
      </PageHeader>
      <Section title={`In stock (${items.length})`}>
        <DataTable
          label="Medicines"
          rows={items}
          rowKey={(item) => item.id}
          loading={loading}
          error={error}
          empty="No medicines in stock yet."
          columns={[
            { header: 'Medicine', primary: true, cell: (item) => item.name },
            { header: 'Category', cell: (item) => item.category },
            { header: 'Batch', cell: (item) => <span className="font-mono text-[0.8rem] whitespace-nowrap">{item.batchNumber}</span> },
            {
              header: 'Expires',
              cell: (item) =>
                item.expiryDate < today
                  ? <StatusBadge tone="danger">Expired {item.expiryDate}</StatusBadge>
                  : <span className="whitespace-nowrap tabular-nums">{item.expiryDate}</span>,
            },
            { header: 'Price', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatRupees(item.unitPrice)}</span> },
            {
              header: 'Stock',
              cell: (item) => (
                <span className="inline-flex flex-wrap items-center gap-2 tabular-nums">
                  {item.stockQuantity} {item.unit}
                  {item.stockQuantity <= item.reorderLevel && <StatusBadge tone="warning">Low</StatusBadge>}
                </span>
              ),
            },
            {
              header: 'Actions',
              actions: true,
              cell: (item) =>
                canEdit && (
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="outline" size="sm" aria-label={`Take 1 ${item.name}`} disabled={item.stockQuantity === 0} onClick={() => adjust(item.id, -1)}><Minus /> 1</Button>
                    <Button variant="outline" size="sm" aria-label={`Add 10 ${item.name}`} onClick={() => adjust(item.id, 10)}><Plus /> 10</Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      {adding && <AddMedicineDialog onClose={() => setAdding(false)} />}
    </Page>
  );
}

function AddMedicineDialog({ onClose }: { onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm(() => ({
    name: '', category: CATEGORIES[0], unit: UNITS[0], stockQuantity: '', unitPrice: '', reorderLevel: '20',
    batchNumber: newBatchCode(), expiryDate: defaultExpiryDate(),
  }));
  return (
    <FormDialog
      title="Add medicine"
      submitLabel="Add medicine"
      onClose={onClose}
      onSubmit={() => save(() => inventoryStore.create(values), (item) => `${item.name} added to stock.`)}
    >
      <TextField label="Name" required {...bind('name')} />
      <div className="grid grid-cols-2 gap-4">
        <SelectField label="Category" options={CATEGORIES} {...bind('category')} />
        <SelectField label="Unit" options={UNITS} {...bind('unit')} />
        <TextField label="Quantity" type="number" min={0} step="any" required {...bind('stockQuantity')} />
        <TextField label="Price per unit (₹)" type="number" min={0} step="0.01" required {...bind('unitPrice')} />
        <TextField label="Warn when below" type="number" min={0} step="any" required {...bind('reorderLevel')} />
        <TextField label="Expiry date" type="date" required {...bind('expiryDate')} />
      </div>
      <TextField label="Batch number" {...bind('batchNumber')} />
    </FormDialog>
  );
}
