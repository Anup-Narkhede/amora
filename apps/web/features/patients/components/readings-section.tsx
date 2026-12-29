'use client';

import { Activity } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { FormDialog } from '@/components/app/form-dialog';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { ReadingsFields } from '@/features/ipd/components/readings-fields';
import { BLANK_READINGS } from '@/features/ipd/logic';
import { careStore } from '@/features/ipd/store';
import type { Vitals } from '@/features/ipd/types';
import { useAction, useForm } from '@/lib/hooks';
import type { Patient } from '../types';

const SHOWN = 5;

/** The first thing on a patient's record: BP and the other readings, for outpatients and inpatients alike. */
export function ReadingsSection({ patient, readings, canEdit }: { patient: Patient; readings: Vitals[]; canEdit: boolean }) {
  const [recording, setRecording] = useState(false);
  return (
    <Section
      title="Readings"
      description={readings.length > SHOWN ? `The latest ${SHOWN} of ${readings.length}` : undefined}
      actions={canEdit && <Button size="sm" onClick={() => setRecording(true)}><Activity /> Record readings</Button>}
    >
      <DataTable
        label="Readings"
        rows={readings.slice(0, SHOWN)}
        rowKey={(entry) => entry.id}
        empty="No readings yet."
        columns={[
          { header: 'Time', primary: true, cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.date}</span> },
          { header: 'BP', cell: (entry) => entry.bp },
          { header: 'Pulse', cell: (entry) => entry.pulse },
          { header: 'Temp', cell: (entry) => entry.temp },
          { header: 'Weight', cell: (entry) => entry.weight },
          { header: 'SpO₂', cell: (entry) => entry.spo2 },
          { header: 'Breathing', cell: (entry) => entry.respRate },
          { header: 'By', cell: (entry) => entry.nurse },
        ]}
      />
      {recording && <RecordDialog patient={patient} onClose={() => setRecording(false)} />}
    </Section>
  );
}

function RecordDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm(BLANK_READINGS);
  return (
    <FormDialog
      title={`Readings for ${patient.fullName}`}
      description="Leave out what you didn't measure."
      submitLabel="Save readings"
      onClose={onClose}
      onSubmit={() => save(() => careStore.addVitals(patient.id, values), 'Readings saved.')}
    >
      <ReadingsFields bind={bind} />
    </FormDialog>
  );
}
