'use client';

import { CalendarCheck, Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import type { PanchakarmaSession } from '@/features/panchakarma/logic';
import { panchakarmaStore } from '@/features/panchakarma/store';
import { PatientSelect } from '@/features/patients/components/patient-select';
import { patientStore } from '@/features/patients/store';
import type { Patient } from '@/features/patients/types';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { therapistOptions } from '@/features/staff/logic';
import { staffStore } from '@/features/staff/store';
import type { Treatment } from '@/features/treatments/logic';
import { treatmentStore } from '@/features/treatments/store';
import { todayLocal } from '@/lib/dates';
import { useAction, useCollection, useForm } from '@/lib/hooks';

const STATUS: Record<PanchakarmaSession['status'], { label: string; tone: Tone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  IN_PROGRESS: { label: 'In progress', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'success' },
};
/** Courses are of therapies. Consultations and medicines are on the price list too. */
const NOT_THERAPIES = ['Consultation', 'Pharmacy'];
const STAGES = ['Purvakarma (Preparatory)', 'Pradhanakarma (Main Procedure)', 'Paschatkarma (Post-Care / Samsarjana)'];

export default function PanchakarmaPage() {
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { data: staff } = useCollection(hospitalId, staffStore);
  const { data: treatments, loading: treatmentsLoading } = useCollection(hospitalId, treatmentStore);
  const { data: protocols, loading, error } = useCollection(hospitalId, panchakarmaStore);
  const { run, pending } = useAction();
  const [assigning, setAssigning] = useState(false);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'ipd', 'edit');

  return (
    <Page>
      <PageHeader title="Panchakarma" description="Therapy courses and their progress">
        {canEdit && (
          <Button disabled={patientsLoading || treatmentsLoading} onClick={() => setAssigning(true)}><Plus /> Assign therapy</Button>
        )}
      </PageHeader>
      <Section title={`Therapy courses (${protocols.length})`}>
        <DataTable
          label="Therapy courses"
          rows={protocols}
          rowKey={(item) => item.id}
          loading={loading}
          error={error}
          empty="No therapies assigned yet."
          columns={[
            { header: 'Patient', primary: true, cell: (item) => item.patientName },
            {
              header: 'Therapy',
              cell: (item) => (
                <div className="max-md:text-right">
                  {item.therapyName}
                  <div className="text-xs text-muted-foreground">{item.stage}</div>
                </div>
              ),
            },
            { header: 'Therapist', cell: (item) => item.therapistName },
            {
              header: 'Progress',
              cell: (item) => (
                <div className="flex items-center gap-2">
                  <div
                    role="progressbar"
                    aria-label={`Days completed for ${item.patientName}`}
                    aria-valuenow={item.completedDays}
                    aria-valuemax={item.totalDays}
                    className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full bg-primary" style={{ width: `${(item.completedDays / item.totalDays) * 100}%` }} />
                  </div>
                  <span className="text-xs tabular-nums">Day {item.completedDays} of {item.totalDays}</span>
                </div>
              ),
            },
            { header: 'Status', cell: (item) => <StatusBadge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</StatusBadge> },
            {
              header: 'Actions',
              actions: true,
              cell: (item) =>
                canEdit && item.status !== 'COMPLETED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      void run(
                        () => panchakarmaStore.update(item.id, { dayCompleted: true }),
                        (updated) => `Day ${updated.completedDays} recorded for ${updated.patientName}.`
                      )
                    }
                  >
                    <CalendarCheck /> Record day
                  </Button>
                ),
            },
          ]}
        />
      </Section>
      {assigning && (
        <AssignDialog
          patients={patients}
          therapists={therapistOptions(staff)}
          treatments={treatments.filter((item) => !NOT_THERAPIES.includes(item.category))}
          onClose={() => setAssigning(false)}
        />
      )}
    </Page>
  );
}

function AssignDialog({ patients, therapists, treatments, onClose }: {
  patients: Patient[];
  therapists: string[];
  treatments: Treatment[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const [treatmentId, setTreatmentId] = useState(treatments[0]?.id ?? '');
  const treatment = treatments.find((item) => item.id === treatmentId);
  const { values, bind } = useForm({
    patientId: patients[0]?.id ?? '',
    therapyName: '',
    stage: STAGES[0],
    therapistName: therapists[0],
    startDate: todayLocal(),
    totalDays: '7',
    notes: '',
  });
  return (
    <FormDialog
      title="Assign therapy"
      submitLabel="Assign therapy"
      disabled={patients.length === 0}
      onClose={onClose}
      onSubmit={() =>
        save(
          () => panchakarmaStore.create({ ...values, therapyName: treatment?.treatmentName ?? values.therapyName }),
          (item) => `${item.therapyName} assigned to ${item.patientName} for ${item.totalDays} days.`
        )
      }
    >
      <PatientSelect patients={patients} {...bind('patientId')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Therapy"
          options={[...treatments.map((item) => ({ value: item.id, label: item.treatmentName })), { value: '', label: 'Something else' }]}
          value={treatment?.id ?? ''}
          onChange={setTreatmentId}
        />
        <SelectField label="Stage" options={STAGES} {...bind('stage')} />
        {!treatment && <TextField label="Therapy name" required className="sm:col-span-2" {...bind('therapyName')} />}
        <TextField label="Start date" type="date" required {...bind('startDate')} />
        <TextField label="Number of days" type="number" min={1} max={90} required {...bind('totalDays')} />
      </div>
      <SelectField label="Therapist" options={therapists} {...bind('therapistName')} />
      <TextAreaField label="Instructions for the therapist" rows={2} placeholder="e.g. Mahanarayana Taila, lukewarm, 45 minutes" {...bind('notes')} />
    </FormDialog>
  );
}
