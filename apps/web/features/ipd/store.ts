import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { PendingCharge } from '../billing/types';
import { patientSource } from '../patients/store';
import type { Patient } from '../patients/types';
import { normalizeDiet, normalizeEntry } from './logic';
import type { CareRecord, Diet, SoapNote, Therapy, Vitals } from './types';

type PatientRef = Pick<Patient, 'id' | 'uhid'>;

export const vitalsStore = (patient: PatientRef) =>
  createCollection<Vitals>(KEYS.vitals(patient.id), {
    ...patientSource(KEYS.vitals, patient),
    normalize: normalizeEntry('vitals'),
  });

export const dietStore = (patient: PatientRef) =>
  createCollection<Diet>(KEYS.diets(patient.id), {
    ...patientSource(KEYS.diets, patient),
    normalize: normalizeDiet,
  });

export const therapyStore = (patient: PatientRef) =>
  createCollection<Therapy>(KEYS.therapies(patient.id), {
    ...patientSource(KEYS.therapies, patient),
    normalize: normalizeEntry('therapy'),
  });

export const soapNoteStore = (patient: PatientRef) =>
  createCollection<SoapNote>(KEYS.soapNotes(patient.id), {
    ...patientSource(KEYS.soapNotes, patient),
    normalize: normalizeEntry('soap'),
  });

export const pendingChargeStore = (patient: PatientRef) =>
  createCollection<PendingCharge>(
    KEYS.pendingCharges(patient.id),
    patientSource(KEYS.pendingCharges, patient)
  );

export async function loadCareRecord(patient: PatientRef): Promise<CareRecord> {
  const [vitals, diets, therapies] = await Promise.all([
    vitalsStore(patient).list(),
    dietStore(patient).list(),
    therapyStore(patient).list(),
  ]);
  return { vitals, diets, therapies };
}
