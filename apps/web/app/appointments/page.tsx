'use client';

import { CalendarPlus, Check, X } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import type { Appointment } from '@/features/appointments/logic';
import { appointmentStore } from '@/features/appointments/store';
import { patientStore } from '@/features/patients/store';
import type { Patient } from '@/features/patients/types';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useAction, useCollection, useForm } from '@/lib/hooks';

const STATUS: Record<Appointment['status'], { label: string; tone: Tone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};
const SERVICES = [
  'OPD Consultation',
  'Abhyanga + Swedana (Therapy Room 1)',
  'Shirodhara Protocol (Therapy Room 2)',
  'Vamana / Virechana Panchakarma Session',
  'Basti / Nasya Session',
];
const SLOTS = [
  '09:00 AM - 09:30 AM', '10:00 AM - 10:30 AM', '11:00 AM - 12:15 PM', '02:00 PM - 02:30 PM', '04:00 PM - 05:15 PM',
];

export default function AppointmentsPage() {
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { data: appointments, loading, error } = useCollection(hospitalId, appointmentStore);
  const { run, pending } = useAction();
  const [date, setDate] = useState(() => todayLocal());
  const [booking, setBooking] = useState(false);
  if (!session) return <PageLoading />;

  const canEdit = can(session.user, 'opd', 'edit');
  const shown = appointments.filter((item) => item.date === date);
  const count = (status: Appointment['status']) => shown.filter((item) => item.status === status).length;
  const setStatus = (item: Appointment, status: Appointment['status']) =>
    void run(
      () => appointmentStore.update(item.id, { status }),
      `${item.patientName}'s appointment is ${STATUS[status].label.toLowerCase()}.`
    );

  return (
    <Page>
      <PageHeader title="Appointments" description="Consultations and therapy bookings">
        {canEdit && (
          <Button disabled={patientsLoading} onClick={() => setBooking(true)}><CalendarPlus /> Book appointment</Button>
        )}
      </PageHeader>
      <TextField label="Date" type="date" className="w-48" value={date} onChange={(value) => value && setDate(value)} />
      <Section
        title={date === todayLocal() ? 'Today' : new Date(`${date}T00:00`).toLocaleDateString('en-IN', { dateStyle: 'full' })}
        description={`${count('SCHEDULED')} scheduled, ${count('COMPLETED')} completed`}
      >
        <DataTable
          label="Appointments"
          rows={shown}
          rowKey={(item) => item.id}
          loading={loading}
          error={error}
          empty="Nothing booked for this day."
          columns={[
            {
              header: 'Patient',
              primary: true,
              cell: (item) => (
                <div>
                  {item.patientName}
                  <div className="font-mono text-xs font-normal text-muted-foreground">{item.uhid}</div>
                </div>
              ),
            },
            { header: 'Time', cell: (item) => <span className="whitespace-nowrap tabular-nums">{item.timeSlot}</span> },
            {
              header: 'For',
              cell: (item) => (
                <div className="max-md:text-right">
                  {item.appointmentType}
                  {item.notes && <div className="text-xs text-muted-foreground">{item.notes}</div>}
                </div>
              ),
            },
            { header: 'With', cell: (item) => item.therapistOrDoctor },
            { header: 'Status', cell: (item) => <StatusBadge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</StatusBadge> },
            {
              header: 'Actions',
              actions: true,
              cell: (item) =>
                canEdit && item.status === 'SCHEDULED' && (
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus(item, 'COMPLETED')}><Check /> Complete</Button>
                    <Button variant="ghost" size="sm" disabled={pending} onClick={() => setStatus(item, 'CANCELLED')}><X /> Cancel</Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      {booking && (
        <BookDialog patients={patients} date={date} assignee={session.user.staffName} onClose={() => setBooking(false)} />
      )}
    </Page>
  );
}

function BookDialog({ patients, date, assignee, onClose }: {
  patients: Patient[];
  date: string;
  assignee: string;
  onClose: () => void;
}) {
  const { save } = useAction();
  const { values, bind } = useForm({
    patientId: patients[0]?.id ?? '',
    appointmentType: SERVICES[0],
    date,
    timeSlot: SLOTS[1],
    therapistOrDoctor: assignee,
    notes: '',
  });
  return (
    <FormDialog
      title="Book appointment"
      submitLabel="Book appointment"
      onClose={onClose}
      onSubmit={() =>
        save(() => appointmentStore.create(values), (item) => `Appointment booked for ${item.patientName}.`)
      }
    >
      <SelectField
        label="Patient"
        options={[
          ...patients.map((patient) => ({ value: patient.id, label: `${patient.fullName} (${patient.uhid})` })),
          { value: '', label: 'Walk-in, not registered' },
        ]}
        {...bind('patientId')}
      />
      <SelectField label="Service" options={SERVICES} {...bind('appointmentType')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Date" type="date" required {...bind('date')} />
        <SelectField label="Time" options={SLOTS} {...bind('timeSlot')} />
      </div>
      <TextField label="With (doctor or staff)" required {...bind('therapistOrDoctor')} />
      <TextField label="Notes" placeholder="e.g. Oil and room to prepare" {...bind('notes')} />
    </FormDialog>
  );
}
