import { DEMO_PATIENTS } from '@/lib/demoData';
import { KEYS, LEGACY_KEYS } from '@/lib/storageKeys';
import { createCollection, createDocument } from '@/lib/store';
import { CARE_STATUS } from './logic';
import type { Consultation, Patient } from './types';

export const patientStore = createCollection<Patient>(KEYS.patients, {
  seed: DEMO_PATIENTS,
  legacyKeys: [LEGACY_KEYS.patients],
  matches: (patient, id) => patient.id === id || patient.uhid === id,
  normalize: (raw) => ({
    ...raw,
    id: raw.id || raw.uhid,
    uhid: raw.uhid || raw.id,
    fullName: raw.fullName || raw.name || 'Patient Record',
    careStatus: raw.careStatus || CARE_STATUS.outpatient,
  }),
});

type PatientRef = Pick<Patient, 'id' | 'uhid'>;

/** Where one patient's records are kept, including older copies saved under the UHID. */
export function patientSource(key: (id: string) => string, patient: PatientRef) {
  return {
    otherKeys: patient.uhid !== patient.id ? [key(patient.uhid)] : [],
    legacyKeys: [patient.id, patient.uhid].map((id) => LEGACY_KEYS.forPatient(key(id))),
  };
}

export const consultationStore = (patient: PatientRef) =>
  createCollection<Consultation>(
    KEYS.consultations(patient.id),
    patientSource(KEYS.consultations, patient)
  );

export interface DischargeSummary {
  dischargedAt?: string;
  finalDiagnosis?: string;
  dischargeAdvice?: string;
}

export const dischargeSummaryStore = (patient: PatientRef) =>
  createDocument<DischargeSummary>(
    KEYS.dischargeSummary(patient.id),
    patientSource(KEYS.dischargeSummary, patient)
  );
