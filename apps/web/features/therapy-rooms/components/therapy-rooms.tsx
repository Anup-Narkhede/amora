'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { useAction, useCollection, useForm } from '@/lib/hooks';
import type { TherapyRoom } from '../logic';
import { therapyRoomStore } from '../store';

export function TherapyRooms({ hospitalId, canEdit }: { hospitalId: string; canEdit: boolean }) {
  const { data: rooms, loading, error } = useCollection(hospitalId, therapyRoomStore);
  const { run } = useAction();
  const [form, setForm] = useState<{ editing?: TherapyRoom } | null>(null);
  const [deleting, setDeleting] = useState<TherapyRoom | null>(null);
  return (
    <>
      <Section
        title={`Therapy rooms (${rooms.length})`}
        description="Where therapy is given. They have no beds, and are chosen when booking an appointment."
        actions={canEdit && <Button variant="outline" size="sm" onClick={() => setForm({})}><Plus /> Add therapy room</Button>}
      >
        <DataTable
          label="Therapy rooms"
          rows={rooms}
          rowKey={(room) => room.id}
          loading={loading}
          error={error}
          empty="No therapy rooms yet."
          columns={[
            { header: 'Name', primary: true, cell: (room) => room.name },
            { header: 'Patients at once', cell: (room) => <span className="tabular-nums">{room.capacity}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (room) =>
                canEdit && (
                  <div className="flex gap-1 md:justify-end">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${room.name}`} onClick={() => setForm({ editing: room })}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${room.name}`} onClick={() => setDeleting(room)}><Trash2 /></Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      {form && <TherapyRoomDialog editing={form.editing} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete ${deleting.name}?`}
          description="Past appointments keep its name."
          confirmLabel="Delete therapy room"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => therapyRoomStore.remove(deleting.id), `${deleting.name} deleted.`)}
        />
      )}
    </>
  );
}

function TherapyRoomDialog({ editing, onClose }: { editing?: TherapyRoom; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ name: editing?.name ?? '', capacity: String(editing?.capacity ?? 1) });
  const title = editing ? `Edit ${editing.name}` : 'Add therapy room';
  return (
    <FormDialog
      title={title}
      submitLabel={editing ? 'Save' : 'Add therapy room'}
      onClose={onClose}
      onSubmit={() => {
        const input = { name: values.name, capacity: Number(values.capacity) };
        return save(
          () => (editing ? therapyRoomStore.update(editing.id, input) : therapyRoomStore.create(input)),
          (room) => `${room.name} ${editing ? 'saved' : 'added'}.`
        );
      }}
    >
      <TextField label="Name" required placeholder="e.g. Therapy Room 1" {...bind('name')} />
      <TextField label="Patients at once" type="number" min={1} max={50} step={1} required hint="More than 1 if several patients can be treated here together." {...bind('capacity')} />
    </FormDialog>
  );
}
