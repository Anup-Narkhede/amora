'use client';

import { CalendarPlus, Check, Pencil, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/app/data-table';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { AppointmentDialog } from '@/features/appointments/components/appointment-dialog';
import { byTime, clashKey, describeClash, formatTimes, type Appointment, type Clash } from '@/features/appointments/logic';
import { appointmentStore } from '@/features/appointments/store';
import { patientStore } from '@/features/patients/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { staffStore } from '@/features/staff/store';
import { therapyRoomStore } from '@/features/therapy-rooms/store';
import { treatmentStore } from '@/features/treatments/store';
import { todayLocal } from '@/lib/dates';
import { AppError, errorMessage } from '@/lib/errors';
import { useAction, useCollection } from '@/lib/hooks';

const STATUS: Record<Appointment['status'], { label: string; tone: Tone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export default function AppointmentsPage() {
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const patients = useCollection(hospitalId, patientStore);
  const treatments = useCollection(hospitalId, treatmentStore);
  const staff = useCollection(hospitalId, staffStore);
  const therapyRooms = useCollection(hospitalId, therapyRoomStore);
  const { data: appointments, loading, error } = useCollection(hospitalId, appointmentStore);
  const { run, save, pending } = useAction();
  const [date, setDate] = useState(() => todayLocal());
  const [form, setForm] = useState<{ editing?: Appointment } | null>(null);
  const [reopening, setReopening] = useState<{ item: Appointment; clashes: Clash[] } | null>(null);
  if (!session) return <PageLoading />;

  const canEdit = can(session.user, 'opd', 'edit');
  const isReady = ![patients, treatments, staff, therapyRooms].some((list) => list.loading || list.error) && !loading && !error;
  const loadError = [patients, treatments, staff, therapyRooms].find((list) => list.error)?.error;
  const shown = appointments.filter((item) => item.date === date).sort(byTime);
  const count = (status: Appointment['status']) => shown.filter((item) => item.status === status).length;
  const setStatus = (item: Appointment, status: Appointment['status']) =>
    void run(
      () => appointmentStore.update(item.id, { status }),
      `${item.patientName}'s appointment is ${STATUS[status].label.toLowerCase()}.`
    );
  // Its time may have been given to someone else since it was cancelled.
  const reopen = async (item: Appointment, accepted: Clash[] = []) => {
    try {
      await save(
        () => appointmentStore.update(item.id, { status: 'SCHEDULED', acceptedClashes: accepted.map(clashKey) }),
        `${item.patientName}'s appointment is scheduled again.`
      );
    } catch (cause) {
      if (cause instanceof AppError && cause.data.clashes) setReopening({ item, clashes: cause.data.clashes as Clash[] });
      else toast.error(errorMessage(cause));
    }
  };

  return (
    <Page>
      <PageHeader title="Appointments" description="Consultations and therapy bookings">
        {canEdit && (
          <Button disabled={!isReady} onClick={() => setForm({})}><CalendarPlus /> Book appointment</Button>
        )}
      </PageHeader>
      {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}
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
            { header: 'Time', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatTimes(item)}</span> },
            {
              header: 'For',
              cell: (item) => (
                <div className="max-md:text-right">
                  {item.appointmentType}
                  {item.notes && <div className="text-xs text-muted-foreground">{item.notes}</div>}
                  {item.overlapAcceptedBy && item.status !== 'CANCELLED' && (
                    <div className="text-xs text-muted-foreground">Overlap accepted by {item.overlapAcceptedBy}</div>
                  )}
                  {item.problems.map((problem) => <div key={problem} className="text-xs font-medium text-destructive">{problem}</div>)}
                </div>
              ),
            },
            { header: 'Where', cell: (item) => (item.place === 'NONE' ? 'No room' : item.placeName || "Patient's room") },
            { header: 'With', cell: (item) => item.therapistOrDoctor },
            { header: 'Status', cell: (item) => <StatusBadge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</StatusBadge> },
            {
              header: 'Actions',
              actions: true,
              cell: (item) =>
                canEdit && (item.status !== 'SCHEDULED' ? (
                  <div className="flex md:justify-end">
                    <Button variant="ghost" size="sm" disabled={pending} aria-label={`Reopen ${item.patientName}`} onClick={() => void reopen(item)}><RotateCcw /> Reopen</Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1 md:justify-end xl:flex-nowrap">
                    <Button variant="ghost" size="icon-sm" disabled={pending || !isReady} aria-label={`Edit ${item.patientName}`} onClick={() => setForm({ editing: item })}><Pencil /></Button>
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus(item, 'COMPLETED')}><Check /> Complete</Button>
                    <Button variant="ghost" size="sm" disabled={pending} onClick={() => setStatus(item, 'CANCELLED')}><X /> Cancel</Button>
                  </div>
                )),
            },
          ]}
        />
      </Section>
      {form && (
        <AppointmentDialog
          editing={form.editing}
          date={date}
          userId={session.user.id}
          patients={patients.data}
          treatments={treatments.data}
          staff={staff.data.filter((member) => !member.isSetupAdmin)}
          therapyRooms={therapyRooms.data}
          appointments={appointments}
          onClose={() => setForm(null)}
        />
      )}
      {reopening && (
        <ConfirmDialog
          title="This overlaps another booking"
          description={`${reopening.clashes.map(describeClash).join('. ')}.`}
          confirmLabel="Reopen anyway"
          onClose={() => setReopening(null)}
          onConfirm={() => void reopen(reopening.item, reopening.clashes)}
        />
      )}
    </Page>
  );
}
