'use client';

import { ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { useAction, useForm } from '@/lib/hooks';
import type { MealTime } from '../logic';
import { mealTimeStore } from '../store';

export function MealTimes({ mealTimes, loading, error, canEdit }: { mealTimes: MealTime[]; loading: boolean; error: string; canEdit: boolean }) {
  const { run, pending } = useAction();
  const [form, setForm] = useState<{ editing?: MealTime } | null>(null);
  const [deleting, setDeleting] = useState<MealTime | null>(null);
  return (
    <>
      <Section
        title="Meal times"
        description="In the order they're served."
        actions={canEdit && <Button variant="outline" size="sm" onClick={() => setForm({})}><Plus /> Add meal time</Button>}
      >
        <DataTable
          label="Meal times"
          rows={mealTimes}
          rowKey={(time) => time.id}
          loading={loading}
          error={error}
          empty="No meal times yet."
          columns={[
            { header: 'Meal time', primary: true, cell: (time) => time.name },
            {
              header: 'Actions',
              actions: true,
              cell: (time) =>
                canEdit && (
                  <div className="flex gap-1 md:justify-end">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${time.name} up`}
                      disabled={pending || time.id === mealTimes[0].id}
                      onClick={() => void run(() => mealTimeStore.update(time.id, { moveUp: true }))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Rename ${time.name}`} onClick={() => setForm({ editing: time })}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${time.name}`} onClick={() => setDeleting(time)}><Trash2 /></Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      {form && <MealTimeDialog editing={form.editing} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete ${deleting.name}?`}
          description="Meals already ordered keep its name."
          confirmLabel="Delete meal time"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => mealTimeStore.remove(deleting.id), `${deleting.name} deleted.`)}
        />
      )}
    </>
  );
}

function MealTimeDialog({ editing, onClose }: { editing?: MealTime; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ name: editing?.name ?? '' });
  return (
    <FormDialog
      title={editing ? 'Rename meal time' : 'Add meal time'}
      submitLabel={editing ? 'Save' : 'Add meal time'}
      onClose={onClose}
      onSubmit={() => save<unknown>(() => (editing ? mealTimeStore.update(editing.id, values) : mealTimeStore.create(values)), 'Meal times saved.')}
    >
      <TextField label="Name" required placeholder="e.g. Morning drink" {...bind('name')} />
    </FormDialog>
  );
}
