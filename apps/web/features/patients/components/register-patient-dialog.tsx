'use client';

import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { ReadingsFields } from '@/features/ipd/components/readings-fields';
import { BLANK_READINGS } from '@/features/ipd/logic';
import { todayLocal } from '@/lib/dates';
import { useAction, useForm } from '@/lib/hooks';
import { calculateAge } from '../logic';
import { patientStore } from '../store';

export const GENDERS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

export function RegisterPatientDialog({ onClose }: { onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ fullName: '', gender: 'MALE', dob: '', phone: '', email: '' });
  const readings = useForm(BLANK_READINGS);
  const age = calculateAge(values.dob);
  return (
    <FormDialog
      title="Register patient"
      submitLabel="Register patient"
      onClose={onClose}
      onSubmit={() =>
        save(() => patientStore.create({ ...values, vitals: readings.values }), (patient) => `${patient.fullName} registered as ${patient.uhid}.`)
      }
    >
      <TextField label="Full name" required autoComplete="off" {...bind('fullName')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Gender" required options={GENDERS} {...bind('gender')} />
        <TextField
          label="Date of birth"
          type="date"
          max={todayLocal()}
          hint={age === null ? undefined : `Age ${age}`}
          {...bind('dob')}
        />
        <TextField label="Phone" type="tel" required autoComplete="off" {...bind('phone')} />
        <TextField label="Email" type="email" autoComplete="off" {...bind('email')} />
      </div>
      <fieldset className="rounded-lg border px-3 pt-2 pb-3">
        <legend className="px-1 text-sm font-medium">Readings, if taken now</legend>
        <ReadingsFields bind={readings.bind} />
      </fieldset>
    </FormDialog>
  );
}
