import { SelectField } from '@/components/app/fields';
import type { Patient } from '../types';

/** Chooses a registered patient. */
export function PatientSelect({ patients, value, onChange }: {
  patients: Patient[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <SelectField
      label="Patient"
      required
      value={value}
      onChange={onChange}
      hint={patients.length === 0 ? 'Register a patient first.' : undefined}
      options={patients.map((patient) => ({ value: patient.id, label: `${patient.fullName} (${patient.uhid})` }))}
    />
  );
}
