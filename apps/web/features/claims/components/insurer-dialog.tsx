'use client';

import { TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { useAction, useForm } from '@/lib/hooks';
import { insurerStore } from '../store';
import type { Insurer } from '../types';

export function InsurerDialog({ insurer, onClose }: { insurer?: Insurer; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({
    name: insurer?.name ?? '',
    email: insurer?.email ?? '',
    phone: insurer?.phone ?? '',
    followUpDays: String(insurer?.followUpDays ?? 7),
  });
  const input = { ...values, followUpDays: Number(values.followUpDays) };
  return (
    <FormDialog
      title={insurer ? `Edit ${insurer.name}` : 'Add insurer'}
      description="The insurance company, or the TPA that handles its claims."
      submitLabel={insurer ? 'Save changes' : 'Add insurer'}
      onClose={onClose}
      onSubmit={() =>
        save(() => (insurer ? insurerStore.update(insurer.id, input) : insurerStore.create(input)), (saved) => `${saved.name} saved.`)
      }
    >
      <TextField label="Name" required placeholder="e.g. Star Health" {...bind('name')} />
      <TextField label="Claims email" type="email" hint="Reminder emails go here." {...bind('email')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone" type="tel" {...bind('phone')} />
        <TextField label="Remind every (days)" type="number" min={1} max={90} required {...bind('followUpDays')} />
      </div>
    </FormDialog>
  );
}
