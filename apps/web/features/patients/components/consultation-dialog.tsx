'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Button } from '@/components/ui/button';
import { hasReadings, measured } from '@/features/ipd/logic';
import type { Readings } from '@/features/ipd/types';
import { useAction, useForm } from '@/lib/hooks';
import { newId } from '@/lib/ids';
import { consultationStore } from '../store';
import type { RxLine } from '../types';

const blankLine = (): RxLine => ({
  id: newId('rx-line'),
  medicineName: '',
  dosage: '1-0-1',
  timing: 'After food',
  durationDays: '7',
  anupana: 'Warm water',
});

export function ConsultationDialog({ patientId, patientName, physician, today, onClose }: {
  patientId: string;
  patientName: string;
  physician: string;
  /** What was measured today, filled in to save typing it twice. */
  today: Readings;
  onClose: () => void;
}) {
  const { save } = useAction();
  const { values, bind } = useForm({
    bp: today.bp, temperature: today.temp, pulse: today.pulse, weight: today.weight, respRate: today.respRate,
    complaints: '', historyOfPresentIllness: '', diagnosis: '',
    naadiPariksha: '', prakriti: '', agni: '', pathyaFollow: '',
  });
  const [lines, setLines] = useState(() => [blankLine()]);
  const setLine = (id: string, name: keyof RxLine) => (value: string) =>
    setLines((current) => current.map((line) => (line.id === id ? { ...line, [name]: value } : line)));

  return (
    <FormDialog
      wide
      title={`New consultation for ${patientName}`}
      description={`Signed by ${physician}`}
      submitLabel="Save consultation"
      onClose={onClose}
      onSubmit={() =>
        save(
          () =>
            consultationStore(patientId).create({
              ...values,
              bp: measured(values.bp, ' mmHg'),
              temperature: measured(values.temperature, ' °F'),
              pulse: measured(values.pulse, ' bpm'),
              weight: measured(values.weight, ' kg'),
              respRate: measured(values.respRate, ' /min'),
              prescriptions: lines.filter((line) => line.medicineName.trim()),
              attendingPhysician: physician,
            }),
          'Consultation saved.'
        )
      }
    >
      {hasReadings(today) && <p className="text-sm text-muted-foreground">Filled in from today&apos;s readings. Change them if you measured again.</p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <TextField label="BP (mmHg)" placeholder="120/80" {...bind('bp')} />
        <TextField label="Temp (°F)" inputMode="decimal" {...bind('temperature')} />
        <TextField label="Pulse (bpm)" inputMode="numeric" {...bind('pulse')} />
        <TextField label="Weight (kg)" inputMode="decimal" {...bind('weight')} />
        <TextField label="Breaths (/min)" inputMode="numeric" {...bind('respRate')} />
      </div>
      <TextAreaField label="Complaints" required rows={2} {...bind('complaints')} />
      <TextAreaField label="History of present illness" rows={2} {...bind('historyOfPresentIllness')} />
      <TextAreaField label="Diagnosis (Roga Nidan)" required rows={2} {...bind('diagnosis')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Naadi Pariksha" placeholder="e.g. Vata-Pitta Pradhan" {...bind('naadiPariksha')} />
        <TextField label="Prakriti" placeholder="e.g. Pitta-Kapha" {...bind('prakriti')} />
        <TextField label="Agni" placeholder="e.g. Mandagni" {...bind('agni')} />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">Medicines</legend>
        {lines.map((line, index) => (
          <div key={line.id} className="grid grid-cols-2 gap-3 rounded-lg border p-3 sm:grid-cols-[2fr_1fr_1fr_4.5rem_1fr_auto] sm:items-end">
            <TextField label="Medicine" className="col-span-2 sm:col-span-1" value={line.medicineName} onChange={setLine(line.id, 'medicineName')} />
            <TextField label="Dosage" value={line.dosage} onChange={setLine(line.id, 'dosage')} />
            <TextField label="Timing" value={line.timing} onChange={setLine(line.id, 'timing')} />
            <TextField label="Days" inputMode="numeric" value={line.durationDays} onChange={setLine(line.id, 'durationDays')} />
            <TextField label="Anupana" value={line.anupana} onChange={setLine(line.id, 'anupana')} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove medicine ${index + 1}`}
              disabled={lines.length === 1}
              onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setLines((current) => [...current, blankLine()])}>
          <Plus /> Add medicine
        </Button>
      </fieldset>
      <TextAreaField label="Diet and lifestyle advice (Pathya)" placeholder="e.g. Warm, freshly cooked food. Avoid cold water and curd." rows={2} {...bind('pathyaFollow')} />
    </FormDialog>
  );
}
