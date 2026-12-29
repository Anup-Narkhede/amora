'use client';

import { BedDouble, CalendarDays, ReceiptIndianRupee, UserPlus, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { Page, PageHeader, PageLoading, Section, StatCard } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { byTime, formatTimes } from '@/features/appointments/logic';
import { appointmentStore } from '@/features/appointments/store';
import { ClaimTable } from '@/features/claims/components/claim-table';
import { isFollowUpDue, sortByUrgency } from '@/features/claims/logic';
import { claimStore } from '@/features/claims/store';
import { PatientTable } from '@/features/patients/components/patient-table';
import { RegisterPatientDialog } from '@/features/patients/components/register-patient-dialog';
import { isPendingSettlement } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { countOccupiedBeds } from '@/features/rooms/logic';
import { roomStore } from '@/features/rooms/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useCollection } from '@/lib/hooks';

const RECENT = 8;

export default function DashboardPage() {
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const patients = useCollection(hospitalId, patientStore);
  const rooms = useCollection(hospitalId, roomStore);
  const appointments = useCollection(hospitalId, appointmentStore);
  const canBill = can(session?.user, 'billing', 'view');
  const claims = useCollection(canBill ? hospitalId : null, claimStore);
  const [registering, setRegistering] = useState(false);
  if (!session) return <PageLoading />;

  const today = todayLocal();
  const todaysAppointments = appointments.data
    .filter((appointment) => appointment.date === today && appointment.status !== 'CANCELLED')
    .sort(byTime);
  const beds = rooms.data.reduce((sum, room) => sum + room.bedCapacity, 0);
  const followUps = sortByUrgency(claims.data.filter((claim) => isFollowUpDue(claim, today)));
  const unpaid = patients.data.filter((patient) => isPendingSettlement(patient.careStatus));

  return (
    <Page>
      <PageHeader title="Dashboard" description={`Welcome, ${session.user.staffName}`}>
        {can(session.user, 'opd', 'edit') && (
          <Button onClick={() => setRegistering(true)}><UserPlus /> Register patient</Button>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Patients" value={patients.data.length} icon={UsersRound} />
        <StatCard label="Beds in use" value={`${countOccupiedBeds(rooms.data)} of ${beds}`} icon={BedDouble} tone="text-info" />
        <StatCard label="Appointments today" value={todaysAppointments.length} icon={CalendarDays} tone="text-info" />
        <StatCard label="Bills to settle" value={unpaid.length} icon={ReceiptIndianRupee} tone="text-warning" />
      </div>

      {unpaid.length > 0 && canBill && (
        <Section
          title="Discharged, waiting to pay"
          actions={<Button asChild variant="outline" size="sm"><Link href="/billing">Open billing</Link></Button>}
        >
          <PatientTable patients={unpaid} loading={false} empty={null} />
        </Section>
      )}

      {followUps.length > 0 && (
        <Section
          title={`Insurers to follow up today (${followUps.length})`}
          actions={<Button asChild variant="outline" size="sm"><Link href="/claims">All claims</Link></Button>}
        >
          <ClaimTable label="Insurers to follow up today" claims={followUps} user={session.user} empty="" />
        </Section>
      )}

      <Section
        title="Appointments today"
        actions={<Button asChild variant="ghost" size="sm"><Link href="/appointments">All appointments</Link></Button>}
      >
        <DataTable
          label="Appointments today"
          rows={todaysAppointments}
          rowKey={(appointment) => appointment.id}
          loading={appointments.loading}
          error={appointments.error}
          empty="No appointments today."
          columns={[
            { header: 'Patient', primary: true, cell: (appointment) => appointment.patientName },
            { header: 'Time', cell: (appointment) => <span className="whitespace-nowrap tabular-nums">{formatTimes(appointment)}</span> },
            {
              header: 'For',
              cell: (appointment) => (
                <div className="max-md:text-right">
                  {appointment.appointmentType}
                  {appointment.problems.map((problem) => <div key={problem} className="text-xs font-medium text-destructive">{problem}</div>)}
                </div>
              ),
            },
            { header: 'Where', cell: (appointment) => (appointment.place === 'NONE' ? 'No room' : appointment.placeName || "Patient's room") },
            { header: 'With', cell: (appointment) => appointment.therapistOrDoctor },
          ]}
        />
      </Section>

      <Section
        title="Recently registered"
        actions={<Button asChild variant="ghost" size="sm"><Link href="/patients">All patients</Link></Button>}
      >
        <PatientTable
          patients={patients.data.slice(0, RECENT)}
          loading={patients.loading}
          error={patients.error}
          empty="No patients yet. Register the first one to get started."
        />
      </Section>

      {registering && <RegisterPatientDialog onClose={() => setRegistering(false)} />}
    </Page>
  );
}
