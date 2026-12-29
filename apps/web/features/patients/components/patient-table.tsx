import { Mars, Venus } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DataTable } from '@/components/app/data-table';
import { CareStatusBadge } from '@/components/app/status-badge';
import { InsuranceTag } from '@/features/claims/components/claim-badge';
import type { Patient } from '../types';

const GENDER_LABEL: Record<string, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' };

export function describePatient(patient: Pick<Patient, 'gender' | 'age'>): string {
  return [GENDER_LABEL[patient.gender] ?? patient.gender, patient.age === undefined ? null : `${patient.age} yrs`]
    .filter(Boolean)
    .join(', ');
}

export function PatientTable({ patients, loading, error, empty }: {
  patients: Patient[];
  loading: boolean;
  error?: string;
  empty: ReactNode;
}) {
  return (
    <DataTable
      label="Patients"
      rows={patients}
      rowKey={(patient) => patient.id}
      loading={loading}
      error={error}
      empty={empty}
      columns={[
        {
          header: 'Name',
          primary: true,
          cell: (patient) => (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={`/patients/${patient.id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
                {patient.fullName}
              </Link>
              {patient.insurance && <InsuranceTag insurer={patient.insurance.insurerName} />}
            </span>
          ),
        },
        { header: 'UHID', cell: (patient) => <span className="font-mono text-[0.8rem] whitespace-nowrap">{patient.uhid}</span> },
        {
          header: 'Gender and age',
          cell: (patient) => (
            <span className="inline-flex items-center gap-1.5">
              {patient.gender === 'MALE' && <Mars aria-hidden className="size-3.5 text-muted-foreground" />}
              {patient.gender === 'FEMALE' && <Venus aria-hidden className="size-3.5 text-muted-foreground" />}
              {describePatient(patient)}
            </span>
          ),
        },
        { header: 'Phone', cell: (patient) => <span className="whitespace-nowrap tabular-nums">{patient.phone}</span> },
        { header: 'Status', cell: (patient) => <CareStatusBadge status={patient.careStatus} /> },
      ]}
    />
  );
}
