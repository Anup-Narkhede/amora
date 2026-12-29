'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Button } from '@/components/ui/button';
import { PatientSelect } from '@/features/patients/components/patient-select';
import type { Patient } from '@/features/patients/types';
import { useAction, useForm } from '@/lib/hooks';
import { blankMedication, type Medication } from '../logic';
import { prescriptionStore } from '../store';

const FORMS = ['Vati / Tablet', 'Churna / Powder', 'Asava / Arishta', 'Taila / Oil', 'Kwath / Decoction'];

export function PrescriptionDialog({ patients, physician, onClose }: {
  patients: Patient[];
  physician: string;
  onClose: () => void;
}) {
  const { save } = useAction();
  const { values, bind } = useForm({ patientId: patients[0]?.id ?? '', doctorName: physician, diagnosis: '', instructions: '' });
  const [medications, setMedications] = useState(() => [blankMedication()]);
  const setMedication = (id: string, name: keyof Medication) => (value: string) =>
    setMedications((current) =>
      current.map((item) => (item.id === id ? { ...item, [name]: name === 'durationDays' ? Number(value) : value } : item))
    );

  return (
    <FormDialog
      wide
      title="New prescription"
      submitLabel="Issue prescription"
      disabled={patients.length === 0}
      onClose={onClose}
      onSubmit={() =>
        save(
          () => prescriptionStore.create({ ...values, medications }),
          (prescription) => `Prescription issued for ${prescription.patientName}.`
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <PatientSelect patients={patients} {...bind('patientId')} />
        <TextField label="Doctor" required {...bind('doctorName')} />
      </div>
      <TextField label="Diagnosis" required placeholder="e.g. Amavata, joint stiffness" {...bind('diagnosis')} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">Medicines</legend>
        {medications.map((item, index) => (
          <div key={item.id} className="grid grid-cols-2 gap-3 rounded-lg border p-3 sm:grid-cols-[2fr_1.4fr_1fr_4.5rem_auto] sm:items-end">
            <TextField label="Medicine" required className="col-span-2 sm:col-span-1" value={item.medicineName} onChange={setMedication(item.id, 'medicineName')} />
            <SelectField label="Form" options={FORMS} value={item.dosageForm} onChange={setMedication(item.id, 'dosageForm')} />
            <TextField label="Dose" value={item.dosage} onChange={setMedication(item.id, 'dosage')} />
            <TextField label="Days" type="number" min={1} value={String(item.durationDays)} onChange={setMedication(item.id, 'durationDays')} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove medicine ${index + 1}`}
              disabled={medications.length === 1}
              onClick={() => setMedications((current) => current.filter((other) => other.id !== item.id))}
            >
              <X />
            </Button>
            <TextField label="Timing and Anupana" className="col-span-full" value={item.timing} onChange={setMedication(item.id, 'timing')} />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setMedications((current) => [...current, blankMedication()])}>
          <Plus /> Add medicine
        </Button>
      </fieldset>
      <TextAreaField label="Diet and lifestyle advice (Pathya)" rows={2} {...bind('instructions')} />
    </FormDialog>
  );
}
