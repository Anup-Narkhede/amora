'use client';

import { useState } from 'react';
import { SelectField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { careStore } from '@/features/ipd/store';
import type { Room } from '@/features/rooms/types';
import { useAction } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';
import type { Patient } from '../types';

export function AdmitDialog({ patient, rooms, onClose }: { patient: Patient; rooms: Room[]; onClose: () => void }) {
  const { save } = useAction();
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
        save(() => careStore.admit(patient.id, roomId), ({ room }) => `${patient.fullName} admitted to Room ${room.roomNumber}.`)
      }
    >
      <SelectField
        label="Room"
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
