'use client';

import { useState } from 'react';
import { SelectField, TextField, type Option } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { isHospitalized, shortStatus } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import type { Staff } from '@/features/staff/types';
import type { TherapyRoom } from '@/features/therapy-rooms/logic';
import type { Treatment } from '@/features/treatments/logic';
import { AppError } from '@/lib/errors';
import { useAction, useForm } from '@/lib/hooks';
import {
  addMinutes, clashKey, findClashes, formatClock, isPlaceAllowed, minutesBetween, readMinutes,
  type Appointment, type AppointmentInput, type Clash, type Place,
} from '../logic';
import { appointmentStore } from '../store';
import { ClashWarning } from './clash-list';

const ROOM = 'ROOM:';
const minutesOf = (treatment: Treatment | undefined) => String((treatment && readMinutes(treatment.duration)) ?? '');

/** Books an appointment, or changes `editing`. */
export function AppointmentDialog({ editing, date, userId, patients, treatments, staff, therapyRooms, appointments, onClose }: {
  editing?: Appointment;
  date: string;
  userId: string;
  patients: Patient[];
  treatments: Treatment[];
  staff: Staff[];
  therapyRooms: TherapyRoom[];
  appointments: Appointment[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const { values, setValues, bind } = useForm(() =>
    editing
      ? {
          patientId: editing.patientId ?? '',
          treatmentId: editing.treatmentId ?? '',
          appointmentType: editing.appointmentType,
          date: editing.date,
          startTime: editing.startTime,
          duration: editing.startTime ? String(minutesBetween(editing.startTime, editing.endTime)) : '',
          staffId: editing.staffId ?? '',
          where: editing.place === 'THERAPY_ROOM' ? `${ROOM}${editing.therapyRoomId ?? ''}` : (editing.place as string),
          notes: editing.notes,
        }
      : {
          patientId: patients[0]?.id ?? '',
          treatmentId: treatments[0]?.id ?? '',
          appointmentType: '',
          date,
          startTime: '',
          duration: minutesOf(treatments[0]),
          staffId: staff.some((member) => member.id === userId) ? userId : '',
          where: '',
          notes: '',
        }
  );
  // Overlaps the server found that this screen didn't know about yet. They count only for the same entries.
  const [reported, setReported] = useState<{ values: typeof values; clashes: Clash[] } | null>(null);

  const patient = patients.find((item) => item.id === values.patientId);
  const treatment = treatments.find((item) => item.id === values.treatmentId);
  const member = staff.find((item) => item.id === values.staffId);
  const isAdmitted = isHospitalized(patient?.careStatus);

  const places: { value: string; label: string; place: Place }[] = [
    ...therapyRooms.map((room) => ({ value: `${ROOM}${room.id}`, label: room.name, place: 'THERAPY_ROOM' as const })),
    ...(patient && isAdmitted
      ? [{ value: 'PATIENT_ROOM', label: `Patient's own room (${shortStatus(patient.careStatus).replace('In ', '')})`, place: 'PATIENT_ROOM' as const }]
      : []),
    { value: 'NONE', label: 'No room needed', place: 'NONE' as const },
  ].filter(({ place }) => isPlaceAllowed(place, treatment?.givenIn));
  // A choice that no longer fits the patient or treatment is dropped. With only one place left, that one is used.
  const where = places.find((item) => item.value === values.where) ?? (places.length === 1 ? places[0] : undefined);
  const therapyRoom = therapyRooms.find((room) => where?.value === `${ROOM}${room.id}`);
  const placeHint =
    places.length > 0
      ? undefined
      : isPlaceAllowed('THERAPY_ROOM', treatment?.givenIn)
        ? 'This needs a therapy room. Add one under Rooms first.'
        : "This is only given in the patient's own room, and they aren't admitted.";

  const endTime = addMinutes(values.startTime, Number(values.duration)) ?? '';
  const isTooLate = Boolean(values.startTime && Number(values.duration) > 0 && !endTime);
  const found = findClashes(
    {
      id: editing?.id ?? '',
      patientId: values.patientId || undefined,
      patientName: patient?.fullName ?? '',
      date: values.date,
      startTime: endTime && values.startTime,
      endTime,
      staffId: values.staffId || undefined,
      therapistOrDoctor: member?.staffName ?? '',
      place: where?.place ?? 'NONE',
      therapyRoomId: therapyRoom?.id,
      placeName: therapyRoom?.name ?? '',
    },
    appointments,
    therapyRoom?.capacity
  );
  const extra = reported?.values === values ? reported.clashes : [];
  const clashes = [...found, ...extra.filter((clash) => !found.some((item) => clashKey(item) === clashKey(clash)))];

  const chooseTreatment = (id: string) =>
    setValues((current) => ({
      ...current,
      treatmentId: id,
      duration: minutesOf(treatments.find((item) => item.id === id)),
      appointmentType: '',
    }));

  const submit = async () => {
    if (isTooLate) throw new AppError('It must end before midnight. Choose an earlier time or a shorter duration.');
    const input: AppointmentInput = {
      patientId: values.patientId,
      treatmentId: values.treatmentId,
      appointmentType: values.appointmentType,
      date: values.date,
      startTime: values.startTime,
      endTime,
      staffId: values.staffId,
      place: where?.place ?? 'NONE',
      therapyRoomId: therapyRoom?.id ?? '',
      notes: values.notes,
      acceptedClashes: clashes.map(clashKey),
    };
    try {
      await save(
        () => (editing ? appointmentStore.update(editing.id, input) : appointmentStore.create(input)),
        (item) => `Appointment ${editing ? 'saved' : 'booked'} for ${item.patientName}.`
      );
    } catch (error) {
      if (error instanceof AppError && error.data.clashes) setReported({ values, clashes: error.data.clashes as Clash[] });
      throw error;
    }
  };

  const action = editing ? 'Save changes' : 'Book appointment';
  const patientOptions: Option[] = [
    ...patients.map((item) => ({ value: item.id, label: `${item.fullName} (${item.uhid})` })),
    { value: '', label: 'Walk-in, not registered' },
  ];
  return (
    <FormDialog
      title={editing ? 'Edit appointment' : 'Book appointment'}
      submitLabel={clashes.length === 0 ? action : editing ? 'Save anyway' : 'Book anyway'}
      onClose={onClose}
      onSubmit={submit}
    >
      <SelectField label="Patient" options={patientOptions} {...bind('patientId')} />
      <SelectField
        label="Treatment"
        options={[...treatments.map((item) => ({ value: item.id, label: item.treatmentName })), { value: '', label: 'Something else' }]}
        value={values.treatmentId}
        onChange={chooseTreatment}
      />
      {!values.treatmentId && <TextField label="What for" required {...bind('appointmentType')} />}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label="Date" type="date" required className="col-span-2 sm:col-span-1" {...bind('date')} />
        <TextField
          label="Start time"
          type="time"
          required
          hint={editing && !editing.startTime ? `It said "${editing.timeSlot}".` : undefined}
          {...bind('startTime')}
        />
        <TextField label="Minutes" type="number" inputMode="numeric" min={1} max={1439} step={1} required {...bind('duration')} />
      </div>
      <p aria-live="polite" className={isTooLate ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
        {isTooLate ? 'It must end before midnight.' : endTime ? `Ends at ${formatClock(endTime)}.` : 'Choose a start time to see when it ends.'}
      </p>
      <SelectField
        label="Where"
        required
        hint={placeHint}
        value={where?.value ?? ''}
        onChange={(value) => setValues((current) => ({ ...current, where: value }))}
        options={where && places.length === 1 ? places : [{ value: '', label: 'Choose a place' }, ...places]}
      />
      <SelectField
        label="With"
        options={[
          ...staff.map((item) => ({ value: item.id, label: `${item.staffName} (${item.roleType})` })),
          { value: '', label: editing && !editing.staffId ? editing.therapistOrDoctor : 'Not decided yet' },
        ]}
        {...bind('staffId')}
      />
      <TextField label="Notes" placeholder="e.g. Oil to prepare" {...bind('notes')} />
      <div role="status">{clashes.length > 0 && <ClashWarning clashes={clashes} />}</div>
    </FormDialog>
  );
}
