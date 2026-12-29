'use client';

import { FilePlus2, Printer } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { PrintDetails, PrintDocument, PrintSection, PrintSignature, PrintTable, usePrint } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { describePatient } from '@/features/patients/components/patient-table';
import { patientStore } from '@/features/patients/store';
import { PrescriptionDialog } from '@/features/prescriptions/components/prescription-dialog';
import type { Prescription } from '@/features/prescriptions/logic';
import { prescriptionStore } from '@/features/prescriptions/store';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { formatDate } from '@/lib/dates';
import { useCollection } from '@/lib/hooks';

export default function PrescriptionsPage() {
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { data: prescriptions, loading, error } = useCollection(hospitalId, prescriptionStore);
  const { print, printArea } = usePrint();
  const [creating, setCreating] = useState(false);
  if (!session) return <PageLoading />;

  return (
    <Page>
      <PageHeader title="Prescriptions" description="Medicines issued to patients">
        {isPhysicianOrAdmin(session.user) && (
          <Button disabled={patientsLoading} onClick={() => setCreating(true)}><FilePlus2 /> New prescription</Button>
        )}
      </PageHeader>
      <Section title={`Issued (${prescriptions.length})`}>
        <DataTable
          label="Prescriptions"
          rows={prescriptions}
          rowKey={(item) => item.id}
          loading={loading}
          error={error}
          empty="No prescriptions yet."
          columns={[
            { header: 'Patient', primary: true, cell: (item) => item.patientName },
            { header: 'Diagnosis', cell: (item) => item.diagnosis },
            { header: 'Medicines', cell: (item) => item.medications.map((medicine) => medicine.medicineName).join(', ') },
            { header: 'Doctor', cell: (item) => item.doctorName },
            { header: 'Date', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDate(new Date(item.createdAt))}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (item) => (
                <Button variant="outline" size="sm" onClick={() => print(<PrescriptionPrint prescription={item} />)}>
                  <Printer /> Print
                </Button>
              ),
            },
          ]}
        />
      </Section>
      {creating && (
        <PrescriptionDialog patients={patients} physician={session.user.staffName} onClose={() => setCreating(false)} />
      )}
      {printArea}
    </Page>
  );
}

function PrescriptionPrint({ prescription }: { prescription: Prescription }) {
  const { patient } = prescription;
  return (
    <PrintDocument title="Prescription">
      <PrintDetails
        items={[
          ['Patient', prescription.patientName],
          ['UHID', patient?.uhid],
          ['Gender and age', patient && describePatient({ gender: patient.gender ?? '', age: patient.age })],
          ['Date', formatDate(new Date(prescription.createdAt))],
          ['Diagnosis', prescription.diagnosis],
        ]}
      />
      <PrintTable
        headers={['Medicine', 'Form', 'Dose', 'Timing and Anupana', 'Days']}
        rows={prescription.medications.map((item) => [item.medicineName, item.dosageForm, item.dosage, item.timing, item.durationDays])}
      />
      {prescription.instructions && (
        <PrintSection title="Diet and lifestyle"><p className="whitespace-pre-wrap">{prescription.instructions}</p></PrintSection>
      )}
      <PrintSignature name={prescription.doctorName} />
    </PrintDocument>
  );
}
