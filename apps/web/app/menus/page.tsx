'use client';

import { Pencil, Plus, Power, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { CheckboxField, SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { SavedPlans } from '@/features/diet-plans/components/saved-plans';
import { GST_OPTIONS } from '@/features/billing/components/gst-options';
import { AssignDialog } from '@/features/menus/components/assign-dialog';
import { MealTimes } from '@/features/menus/components/meal-times';
import { chargeLabel, INCLUDED, type Dish, type MealTime } from '@/features/menus/logic';
import { dishStore, mealTimeStore } from '@/features/menus/store';
import { isHospitalized } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { can, isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { useAction, useCollection, useForm } from '@/lib/hooks';

export default function MenusPage() {
  const session = useSession('kitchen');
  const hospitalId = session?.hospitalId ?? null;
  const { data: dishes, loading, error } = useCollection(hospitalId, dishStore);
  const mealTimes = useCollection(hospitalId, mealTimeStore);
  const patients = useCollection(hospitalId, patientStore);
  const { run, pending } = useAction();
  const [form, setForm] = useState<{ editing?: Dish } | null>(null);
  const [assigning, setAssigning] = useState<Dish | null>(null);
  const [deleting, setDeleting] = useState<Dish | null>(null);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'kitchen', 'edit');
  const canOrder = can(session.user, 'ipd', 'edit');
  const isReady = !mealTimes.loading && !patients.loading;
  const timesOf = (dish: Dish) =>
    dish.mealTimeIds.length === 0
      ? 'Any'
      : mealTimes.data.filter((time) => dish.mealTimeIds.includes(time.id)).map((time) => time.name.replace(/\s*\(.*\)$/, '')).join(', ');

  return (
    <Page>
      <PageHeader title="Menus" description="Dishes your kitchen makes, ready to assign to admitted patients">
        {canEdit && <Button disabled={!isReady} onClick={() => setForm({})}><Plus /> Add dish</Button>}
      </PageHeader>
      <Section title={`Dishes (${dishes.length})`}>
        <DataTable
          label="Dishes"
          rows={dishes}
          rowKey={(dish) => dish.id}
          loading={loading || mealTimes.loading}
          error={error}
          empty="No dishes yet. Add the first one to start assigning meals."
          columns={[
            {
              header: 'Dish',
              primary: true,
              cell: (dish) => (
                <div>
                  {dish.name}
                  {dish.tags && <div className="text-xs font-normal text-muted-foreground">{dish.tags}</div>}
                </div>
              ),
            },
            { header: 'Meals', cell: (dish) => <span className="max-md:text-right">{timesOf(dish)}</span> },
            { header: 'Contains', cell: (dish) => dish.allergens || 'Nothing noted' },
            {
              header: 'Charge',
              cell: (dish) => <StatusBadge tone={dish.isCharged ? 'info' : 'neutral'}>{dish.isCharged ? `Charged: ${chargeLabel(dish)}` : INCLUDED}</StatusBadge>,
            },
            { header: 'Status', cell: (dish) => <StatusBadge tone={dish.isAvailable ? 'success' : 'neutral'}>{dish.isAvailable ? 'Available' : 'Off'}</StatusBadge> },
            {
              header: 'Actions',
              actions: true,
              cell: (dish) => (
                <div className="flex flex-wrap gap-1 md:justify-end lg:flex-nowrap">
                  {canOrder && dish.isAvailable && (
                    <Button variant="outline" size="sm" aria-label={`Assign ${dish.name}`} disabled={!isReady} onClick={() => setAssigning(dish)}><Send /> Assign</Button>
                  )}
                  {canEdit && (
                    <>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${dish.name}`} onClick={() => setForm({ editing: dish })}><Pencil /></Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Switch ${dish.name} ${dish.isAvailable ? 'off' : 'on'}`}
                        disabled={pending}
                        onClick={() =>
                          void run(
                            () => dishStore.update(dish.id, { isAvailable: !dish.isAvailable }),
                            (saved) => `${saved.name} is ${saved.isAvailable ? 'available' : 'off'}.`
                          )
                        }
                      >
                        <Power />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${dish.name}`} onClick={() => setDeleting(dish)}><Trash2 /></Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Section>
      <SavedPlans
        hospitalId={session.hospitalId}
        mealTimes={mealTimes.data}
        dishes={dishes}
        isReady={isReady && !loading}
        canEdit={isPhysicianOrAdmin(session.user)}
      />
      <MealTimes mealTimes={mealTimes.data} loading={mealTimes.loading} error={mealTimes.error} canEdit={canEdit} />
      {form && <DishDialog editing={form.editing} mealTimes={mealTimes.data} onClose={() => setForm(null)} />}
      {assigning && (
        <AssignDialog
          dish={assigning}
          mealTimes={mealTimes.data}
          patients={patients.data.filter((patient) => isHospitalized(patient.careStatus))}
          onClose={() => setAssigning(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete ${deleting.name}?`}
          description="Meals already ordered keep its name and will still be made. To pause it for a while, switch it off instead."
          confirmLabel="Delete dish"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => dishStore.remove(deleting.id), `${deleting.name} deleted.`)}
        />
      )}
    </Page>
  );
}

function DishDialog({ editing, mealTimes, onClose }: { editing?: Dish; mealTimes: MealTime[]; onClose: () => void }) {
  const { save } = useAction();
  const { values, setValues, bind } = useForm({
    name: editing?.name ?? '', mealTimeIds: editing?.mealTimeIds ?? [], tags: editing?.tags ?? '', allergens: editing?.allergens ?? '',
    charge: editing?.isCharged ? 'CHARGED' : 'INCLUDED', price: editing?.isCharged ? String(editing.price) : '', gstRate: String(editing?.gstRate ?? 0), sacCode: editing?.sacCode ?? '',
  });
  const isCharged = values.charge === 'CHARGED';
  const { charge: _, ...rest } = values;
  const input = { ...rest, isCharged, price: Number(values.price), gstRate: Number(values.gstRate) };
  return (
    <FormDialog
      title={editing ? `Edit ${editing.name}` : 'Add dish'}
      submitLabel={editing ? 'Save changes' : 'Add dish'}
      onClose={onClose}
      onSubmit={() =>
        save(() => (editing ? dishStore.update(editing.id, input) : dishStore.create(input)), (dish) => `${dish.name} ${editing ? 'saved' : 'added to the menu'}.`)
      }
    >
      <TextField label="Name" required placeholder="e.g. Mung Yusha" {...bind('name')} />
      <fieldset className="rounded-lg border px-3 py-2">
        <legend className="px-1 text-xs text-muted-foreground">Meals it suits (none ticked means any)</legend>
        {mealTimes.map((time) => (
          <CheckboxField
            key={time.id}
            label={time.name}
            checked={values.mealTimeIds.includes(time.id)}
            onChange={(checked) =>
              setValues((current) => ({
                ...current,
                mealTimeIds: checked ? [...current.mealTimeIds, time.id] : current.mealTimeIds.filter((id) => id !== time.id),
              }))
            }
          />
        ))}
      </fieldset>
      <SelectField
        label="Charge"
        options={[{ value: 'INCLUDED', label: 'Included in the stay' }, { value: 'CHARGED', label: 'Charged separately' }]}
        {...bind('charge')}
      />
      {isCharged && (
        <div className="grid grid-cols-3 gap-4">
          <TextField label="Price (₹)" type="number" min={0.01} step="0.01" required {...bind('price')} />
          <SelectField label="GST" options={GST_OPTIONS} {...bind('gstRate')} />
          <TextField label="SAC code" {...bind('sacCode')} />
        </div>
      )}
      <TextField label="Tags" placeholder="e.g. No salt, soft" {...bind('tags')} />
      <TextField label="Contains (allergens)" placeholder="e.g. milk, nuts" hint="Shown to the kitchen and when assigning." {...bind('allergens')} />
    </FormDialog>
  );
}
