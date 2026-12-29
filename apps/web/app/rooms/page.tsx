'use client';

import { Lock, LockOpen, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { countOccupiedBeds } from '@/features/rooms/logic';
import { roomStore } from '@/features/rooms/store';
import type { Room } from '@/features/rooms/types';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { TherapyRooms } from '@/features/therapy-rooms/components/therapy-rooms';
import { useAction, useCollection, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const ROOM_TYPES = ['Private Panchakarma Suite', 'Deluxe Panchakarma Suite', 'Private Recovery Room', 'Standard IPD Bed', 'General Ward', 'ICU Critical Care Bed'];

export default function RoomsPage() {
  const session = useSession('rooms');
  const { data: rooms, loading, error } = useCollection(session?.hospitalId ?? null, roomStore);
  const { run, pending } = useAction();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Room | null>(null);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'rooms', 'edit');
  const beds = rooms.reduce((sum, room) => sum + room.bedCapacity, 0);
  const isFull = (room: Room) => room.status === 'OCCUPIED';

  return (
    <Page>
      <PageHeader title="Rooms" description={`${countOccupiedBeds(rooms)} of ${beds} beds in use`}>
        {canEdit && <Button onClick={() => setAdding(true)}><Plus /> Add room</Button>}
      </PageHeader>
      <Section title={`All rooms (${rooms.length})`}>
        <DataTable
          label="Rooms"
          rows={rooms}
          rowKey={(room) => room.id}
          loading={loading}
          error={error}
          empty="No rooms yet."
          columns={[
            { header: 'Room', primary: true, cell: (room) => <span className="whitespace-nowrap">Room {room.roomNumber}</span> },
            { header: 'Type', cell: (room) => room.roomType },
            { header: 'Per day', cell: (room) => <span className="whitespace-nowrap tabular-nums">{formatRupees(room.dailyRate)}</span> },
            { header: 'Beds in use', cell: (room) => <span className="whitespace-nowrap tabular-nums">{room.occupiedBeds} of {room.bedCapacity}</span> },
            {
              header: 'Patients',
              cell: (room) => room.occupants.map((occupant) => occupant.patientName).join(', ') || room.patientName || 'None',
            },
            {
              header: 'Status',
              cell: (room) => <StatusBadge tone={isFull(room) ? 'warning' : 'success'}>{isFull(room) ? 'Full' : 'Available'}</StatusBadge>,
            },
            {
              header: 'Actions',
              actions: true,
              cell: (room) =>
                canEdit && (
                  <div className="flex gap-1 md:justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending || (isFull(room) && room.occupants.length === room.bedCapacity)}
                      onClick={() =>
                        void run(
                          () => roomStore.update(room.id, { toggleStatus: true }),
                          (updated) => `Room ${updated.roomNumber} is ${isFull(updated) ? 'on hold' : 'available'}.`
                        )
                      }
                    >
                      {isFull(room) ? <><LockOpen /> Release</> : <><Lock /> Hold</>}
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete Room ${room.roomNumber}`} onClick={() => setDeleting(room)}>
                      <Trash2 />
                    </Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      <TherapyRooms hospitalId={session.hospitalId} canEdit={canEdit} />
      {adding && <AddRoomDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete Room ${deleting.roomNumber}?`}
          description="Past stays keep the room number, but no one can be admitted here again."
          confirmLabel="Delete room"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => roomStore.remove(deleting.id), `Room ${deleting.roomNumber} deleted.`)}
        />
      )}
    </Page>
  );
}

function AddRoomDialog({ onClose }: { onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ roomNumber: '', roomType: ROOM_TYPES[0], bedCapacity: '1', dailyRate: '2500' });
  return (
    <FormDialog
      title="Add room"
      submitLabel="Add room"
      onClose={onClose}
      onSubmit={() => save(() => roomStore.create(values), (room) => `Room ${room.roomNumber} added.`)}
    >
      <TextField label="Room number" required {...bind('roomNumber')} />
      <SelectField label="Type" options={ROOM_TYPES} {...bind('roomType')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Number of beds" type="number" min={1} required {...bind('bedCapacity')} />
        <TextField label="Rate per day (₹)" type="number" min={0} step="0.01" required {...bind('dailyRate')} />
      </div>
    </FormDialog>
  );
}
