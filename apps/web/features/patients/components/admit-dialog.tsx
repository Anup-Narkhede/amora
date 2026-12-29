'use client';

import { useState } from 'react';
import { SelectField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { ReadingsFields } from '@/features/ipd/components/readings-fields';
import { BLANK_READINGS } from '@/features/ipd/logic';
import { careStore } from '@/features/ipd/store';
import type { Readings } from '@/features/ipd/types';
import type { Room } from '@/features/rooms/types';
import { useAction, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';
import type { Patient } from '../types';

export function AdmitDialog({ patient, rooms, today, onClose }: {
  patient: Patient;
  rooms: Room[];
  /** What was already measured today. */
  today: Readings;
  onClose: () => void;
}) {
  const { save } = useAction();
  const { values, bind } = useForm(BLANK_READINGS);
  const taken = [['BP', today.bp], ['pulse', today.pulse], ['temp', today.temp], ['weight', today.weight], ['SpO₂', today.spo2], ['breaths', today.respRate]].filter(([, value]) => value);
  const [chosenId, setChosenId] = useState('');
  const isFull = (room: Room) => room.occupiedBeds >= room.bedCapacity;
  const roomId = chosenId || rooms.find((room) => !isFull(room))?.id || '';

  return (
    <FormDialog
      title={`Admit ${patient.fullName}`}
      submitLabel="Admit patient"
      disabled={!roomId}
      onClose={onClose}
      onSubmit={() =>
        save(() => careStore.admit(patient.id, roomId, values), ({ room }) => `${patient.fullName} admitted to Room ${room.roomNumber}.`)
      }
    >
      <fieldset className="rounded-lg border px-3 pt-2 pb-3">
        <legend className="px-1 text-sm font-medium">1. Check readings</legend>
        {taken.length > 0 && (
          <p className="mb-3 text-sm text-muted-foreground">
            Already taken today: {taken.map(([name, value]) => `${name} ${value}`).join(', ')}. Fill in only what you measured again.
          </p>
        )}
        <ReadingsFields bind={bind} />
      </fieldset>
      <SelectField
        label="2. Room"
        required
        value={roomId}
        onChange={setChosenId}
        hint={roomId ? undefined : 'Every bed is taken. Free one or add a room first.'}
        options={rooms.map((room) => ({
          value: room.id,
          disabled: isFull(room),
          label: `Room ${room.roomNumber} · ${room.roomType} · ${formatRupees(room.dailyRate)}/day · ${
            isFull(room) ? 'Full' : `${room.bedCapacity - room.occupiedBeds} free`
          }`,
        }))}
      />
    </FormDialog>
  );
}
