'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { Page, PageHeader, PageLoading } from '@/components/app/page';
import { CareStatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MealsTab, NotesTab, TherapiesTab, VitalsTab } from '@/features/ipd/components/care-tabs';
import { careStore } from '@/features/ipd/store';
import type { CareRecord } from '@/features/ipd/types';
import { isHospitalized } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import type { Patient } from '@/features/patients/types';
import { can, isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { therapistOptions } from '@/features/staff/logic';
import { dishStore, mealTimeStore } from '@/features/menus/store';
import { staffStore } from '@/features/staff/store';
import { treatmentStore } from '@/features/treatments/store';
import { useAction, useCollection, useQuery } from '@/lib/hooks';

type Chart = { patient: Patient; care: CareRecord } | null;

async function loadChart(patientId: string): Promise<Chart> {
  const patient = await patientStore.get(patientId);
  return patient && { patient, care: await careStore.get(patient.id) };
}

export default function InpatientPage() {
  const router = useRouter();
  const patientId = decodeURIComponent(String(useParams().id));
  const session = useSession('ipd');
  const { data: chart, loading, error } = useQuery<Chart>(
    session && [session.hospitalId, 'ipd', patientId],
    () => loadChart(patientId),
    null
  );
  const { data: staff } = useCollection(session?.hospitalId ?? null, staffStore);
  const { data: treatments, loading: treatmentsLoading } = useCollection(session?.hospitalId ?? null, treatmentStore);
  const { data: mealTimes, loading: mealTimesLoading } = useCollection(session?.hospitalId ?? null, mealTimeStore);
  const { data: dishes, loading: dishesLoading } = useCollection(session?.hospitalId ?? null, dishStore);
  const { run, pending } = useAction();
  const [discharging, setDischarging] = useState(false);

  if (!session || loading || treatmentsLoading || mealTimesLoading || dishesLoading) return <PageLoading />;
  if (!chart) {
    return (
      <Page>
        <PageHeader title="Patient not found" description={error || 'This hospital has no patient with that ID.'}>
          <Button asChild variant="outline"><Link href="/patients">All patients</Link></Button>
        </PageHeader>
      </Page>
    );
  }

  const { patient, care } = chart;
  const canEdit = can(session.user, 'ipd', 'edit');
  const admitted = isHospitalized(patient.careStatus);

  const discharge = async () => {
    const done = await run(() => careStore.discharge(patient.id), `${patient.fullName} discharged. The bill is ready to settle.`);
    if (done) router.push(can(session.user, 'billing', 'view') ? '/billing' : `/patients/${patient.id}`);
  };

  return (
    <Page>
      <PageHeader
        title={patient.fullName}
        meta={<CareStatusBadge status={patient.careStatus} />}
        description={
          <>
            Inpatient chart · <span className="font-mono">{patient.uhid}</span>
            {patient.admissionDate && ` · Admitted ${patient.admissionDate}`}
          </>
        }
      >
        <Button asChild variant="outline"><Link href={`/patients/${patient.id}`}>Patient record</Link></Button>
        {admitted && canEdit && (
          <Button disabled={pending} onClick={() => setDischarging(true)}><LogOut /> Discharge</Button>
        )}
      </PageHeader>

      <Tabs defaultValue="vitals" className="gap-4">
        <TabsList className="grid h-auto! w-full grid-cols-2 sm:inline-flex sm:w-fit [&>*]:min-h-8 pointer-coarse:[&>*]:min-h-10">
          <TabsTrigger value="vitals">Vitals ({care.vitals.length})</TabsTrigger>
          <TabsTrigger value="meals">Meals ({care.diets.length})</TabsTrigger>
          <TabsTrigger value="therapies">Therapies ({care.therapies.length})</TabsTrigger>
          <TabsTrigger value="notes">Round notes ({care.soapNotes.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="vitals"><VitalsTab patientId={patient.id} entries={care.vitals} canEdit={canEdit} /></TabsContent>
        <TabsContent value="meals">
          <MealsTab patientId={patient.id} entries={care.diets} canEdit={canEdit} isAdmitted={admitted} mealTimes={mealTimes} dishes={dishes} />
        </TabsContent>
        <TabsContent value="therapies">
          <TherapiesTab patientId={patient.id} entries={care.therapies} canEdit={canEdit} therapists={therapistOptions(staff)} treatments={treatments} />
        </TabsContent>
        <TabsContent value="notes">
          <NotesTab patientId={patient.id} entries={care.soapNotes} canWrite={isPhysicianOrAdmin(session.user)} />
        </TabsContent>
      </Tabs>

      {discharging && (
        <ConfirmDialog
          title={`Discharge ${patient.fullName}?`}
          description="This frees the bed and moves the patient to billing."
          confirmLabel="Discharge patient"
          onClose={() => setDischarging(false)}
          onConfirm={() => void discharge()}
        />
      )}
    </Page>
  );
}
