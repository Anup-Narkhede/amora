'use client';

import { UserPlus, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { PatientTable } from '@/features/patients/components/patient-table';
import { RegisterPatientDialog } from '@/features/patients/components/register-patient-dialog';
import { searchPatients } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { useCollection } from '@/lib/hooks';

export default function PatientsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Patients />
    </Suspense>
  );
}

function Patients() {
  const router = useRouter();
  const search = useSearchParams().get('search') ?? '';
  const session = useSession('opd');
  const { data: patients, loading, error } = useCollection(session?.hospitalId ?? null, patientStore);
  const [registering, setRegistering] = useState(false);
  if (!session) return <PageLoading />;
  const visible = searchPatients(patients, search);

  return (
    <Page>
      <PageHeader title="Patients" description="Records and clinical history">
        {can(session.user, 'opd', 'edit') && (
          <Button onClick={() => setRegistering(true)}><UserPlus /> Register patient</Button>
        )}
      </PageHeader>
      <Section
        title={search ? `Results for “${search}” (${visible.length})` : `All patients (${patients.length})`}
        actions={search && (
          <Button variant="outline" size="sm" onClick={() => router.push('/patients')}><X /> Clear search</Button>
        )}
      >
        <PatientTable
          patients={visible}
          loading={loading}
          error={error}
          empty={search ? 'No patients match this search.' : 'No patients yet. Register the first one to get started.'}
        />
      </Section>
      {registering && <RegisterPatientDialog onClose={() => setRegistering(false)} />}
    </Page>
  );
}
