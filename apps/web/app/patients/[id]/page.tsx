'use client';

import { BedDouble, ClipboardPlus, HeartPulse, ReceiptIndianRupee } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { CareStatusBadge } from '@/components/app/status-badge';
import { usePrint } from '@/components/print/print';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { InsuranceTag } from '@/features/claims/components/claim-badge';
import { InsuranceSection } from '@/features/claims/components/insurance-section';
import { DietSection } from '@/features/diet-plans/components/diet-section';
import { AdmitDialog } from '@/features/patients/components/admit-dialog';
import { ConsultationCard, ConsultationPrint } from '@/features/patients/components/consultation-card';
import { ConsultationDialog } from '@/features/patients/components/consultation-dialog';
import { describePatient } from '@/features/patients/components/patient-table';
import { isHospitalized, isPendingSettlement } from '@/features/patients/logic';
import { consultationStore, patientStore } from '@/features/patients/store';
import type { Consultation, Patient } from '@/features/patients/types';
import { roomStore } from '@/features/rooms/store';
import { can, displayName, isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { formatPhysicianDisplay } from '@/features/staff/logic';
import { useCollection, useQuery } from '@/lib/hooks';

interface Chart {
  patient: Patient | null;
  consultations: Consultation[];
}

async function loadChart(patientId: string): Promise<Chart> {
  const patient = await patientStore.get(patientId);
  return { patient, consultations: patient ? await consultationStore(patient.id).list() : [] };
}

export default function PatientPage() {
  const patientId = decodeURIComponent(String(useParams().id));
  const session = useSession('opd');
  const { data, loading, error } = useQuery<Chart>(
    session && [session.hospitalId, 'chart', patientId],
    () => loadChart(patientId),
    { patient: null, consultations: [] }
  );
  const { data: rooms } = useCollection(session?.hospitalId ?? null, roomStore);
  const { print, printArea } = usePrint();
  const [dialog, setDialog] = useState<'admit' | 'consult' | null>(null);

  if (!session || loading) return <PageLoading />;
  const { patient, consultations } = data;
  if (!patient) {
    return (
      <Page>
        <PageHeader title="Patient not found" description={error || 'This hospital has no patient with that ID.'}>
          <Button asChild variant="outline"><Link href="/patients">All patients</Link></Button>
        </PageHeader>
      </Page>
    );
  }

  const admitted = isHospitalized(patient.careStatus);
  const canPrescribe = isPhysicianOrAdmin(session.user);
  const physician = formatPhysicianDisplay(displayName(session.user, ''), session.user.credentials || session.user.roleType);

  return (
    <Page>
      <PageHeader
        title={patient.fullName}
        meta={
          <>
            <CareStatusBadge status={patient.careStatus} />
            {patient.insurance && <InsuranceTag insurer={patient.insurance.insurerName} />}
          </>
        }
        description={
          <>
            <span className="font-mono">{patient.uhid}</span> · {describePatient(patient)} · {patient.phone}
            {patient.email && ` · ${patient.email}`}
          </>
        }
      >
        {isPhysicianOrAdmin(session.user) && (
          <Button asChild variant="ghost"><Link href={`/audit?patient=${patient.id}`}>Activity</Link></Button>
        )}
        {isPendingSettlement(patient.careStatus) && can(session.user, 'billing', 'view') && (
          <Button asChild variant="outline"><Link href="/billing"><ReceiptIndianRupee /> Settle bill</Link></Button>
        )}
        {(admitted || patient.dischargedAt) && can(session.user, 'ipd', 'view') && (
          <Button asChild variant="outline">
            <Link href={`/ipd/${patient.id}`}><HeartPulse /> {admitted ? 'Inpatient chart' : 'Last inpatient stay'}</Link>
          </Button>
        )}
        {!admitted && can(session.user, 'ipd', 'edit') && (
          <Button variant="outline" onClick={() => setDialog('admit')}><BedDouble /> Admit</Button>
        )}
        {canPrescribe && (
          <Button onClick={() => setDialog('consult')}><ClipboardPlus /> New consultation</Button>
        )}
      </PageHeader>

      {patient.dischargedAt && (
        <Alert><AlertDescription>Last discharged on {patient.dischargedAt}.</AlertDescription></Alert>
      )}

      <InsuranceSection patient={patient} session={session} />

      <DietSection patient={patient} session={session} />

      <Section title={`Consultations (${consultations.length})`}>
        {consultations.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No consultations yet.{!canPrescribe && ' Only doctors can add one.'}
          </p>
        ) : (
          <div className="divide-y">
            {consultations.map((consultation) => (
              <ConsultationCard
                key={consultation.id}
                consultation={consultation}
                onPrint={() => print(<ConsultationPrint consultation={consultation} patient={patient} />)}
              />
            ))}
          </div>
        )}
      </Section>

      {dialog === 'admit' && <AdmitDialog patient={patient} rooms={rooms} onClose={() => setDialog(null)} />}
      {dialog === 'consult' && (
        <ConsultationDialog
          patientId={patient.id}
          patientName={patient.fullName}
          physician={physician}
          onClose={() => setDialog(null)}
        />
      )}
      {printArea}
    </Page>
  );
}
