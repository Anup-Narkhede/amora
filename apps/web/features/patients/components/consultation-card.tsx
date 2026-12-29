import { Printer } from 'lucide-react';
import { DataTable } from '@/components/app/data-table';
import { Button } from '@/components/ui/button';
import { NOT_MEASURED } from '@/features/ipd/logic';
import { PrintDetails, PrintDocument, PrintSection, PrintSignature, PrintTable } from '@/components/print/print';
import type { Consultation, Patient } from '../types';
import { describePatient } from './patient-table';

const vitals = (consultation: Consultation): [string, string][] => [
  ['BP', consultation.bp],
  ['Temp', consultation.temperature],
  ['Pulse', consultation.pulse],
  ['Weight', consultation.weight],
  ['Breathing', consultation.respRate],
];

const recorded = ([, value]: [string, string]) => value && value !== NOT_MEASURED;

const findings = (consultation: Consultation): [string, string][] => [
  ['Complaints', consultation.complaints],
  ['History', consultation.historyOfPresentIllness],
  ['Diagnosis', consultation.diagnosis],
  ['Naadi Pariksha', consultation.naadiPariksha],
  ['Prakriti', consultation.prakriti],
  ['Agni', consultation.agni],
  ['Diet and lifestyle', consultation.pathyaFollow],
];

export function ConsultationCard({ consultation, onPrint }: { consultation: Consultation; onPrint: () => void }) {
  return (
    <article className="flex flex-col gap-4 p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">{consultation.diagnosis}</h3>
          <p className="text-sm text-muted-foreground">
            {consultation.date} at {consultation.time} · {consultation.attendingPhysician}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onPrint}><Printer /> Print</Button>
      </header>
      {vitals(consultation).some(recorded) && <dl className="flex flex-wrap gap-x-6 gap-y-1 rounded-lg bg-muted/60 px-3 py-2 text-sm">
        {vitals(consultation).filter(recorded).map(([label, value]) => (
          <div key={label} className="flex gap-1.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>}
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {findings(consultation).filter(([label, value]) => value && label !== 'Diagnosis').map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
      {consultation.prescriptions.length > 0 && (
        <div className="overflow-hidden rounded-lg border">
          <DataTable
            label="Prescribed medicines"
            rows={consultation.prescriptions}
            rowKey={(line) => line.id}
            empty={null}
            columns={[
              { header: 'Medicine', primary: true, cell: (line) => line.medicineName },
              { header: 'Dosage', cell: (line) => line.dosage },
              { header: 'Timing', cell: (line) => line.timing },
              { header: 'Days', cell: (line) => line.durationDays },
              { header: 'Anupana', cell: (line) => line.anupana },
            ]}
          />
        </div>
      )}
    </article>
  );
}

export function ConsultationPrint({ consultation, patient }: { consultation: Consultation; patient: Patient }) {
  return (
    <PrintDocument title="Consultation and prescription">
      <PrintDetails
        items={[
          ['Patient', patient.fullName],
          ['UHID', patient.uhid],
          ['Gender and age', describePatient(patient)],
          ['Phone', patient.phone],
          ['Date', `${consultation.date} at ${consultation.time}`],
          ...vitals(consultation).filter(recorded),
        ]}
      />
      {findings(consultation).filter(([label, value]) => value && label !== 'Diet and lifestyle').map(([label, value]) => (
        <PrintSection key={label} title={label}><p className="whitespace-pre-wrap">{value}</p></PrintSection>
      ))}
      {consultation.prescriptions.length > 0 && (
        <PrintSection title="Medicines">
          <PrintTable
            headers={['Medicine', 'Dosage', 'Timing', 'Days', 'Anupana']}
            rows={consultation.prescriptions.map((line) => [line.medicineName, line.dosage, line.timing, line.durationDays, line.anupana])}
          />
        </PrintSection>
      )}
      {consultation.pathyaFollow && (
        <PrintSection title="Diet and lifestyle"><p>{consultation.pathyaFollow}</p></PrintSection>
      )}
      <PrintSignature name={consultation.attendingPhysician} />
    </PrintDocument>
  );
}
