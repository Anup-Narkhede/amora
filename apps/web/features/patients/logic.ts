import { parseDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId, nextNumber } from '@/lib/ids';
import type { Readings } from '../ipd/types';
import type { Patient } from './types';

export const CARE_STATUS = {
  outpatient: 'OPD Outpatient',
  pendingSettlement: 'Discharged (Pending Bill Settlement)',
  settled: 'Discharged (Bill Settled)',
} as const;

export function admittedStatus(room: { roomNumber: string; roomType: string }): string {
  return `IPD Hospitalized (Room ${room.roomNumber} (${room.roomType}))`;
}

/** The status shown on screen for a stored status. */
export function careStatusText(
  status: 'OUTPATIENT' | 'ADMITTED' | 'PENDING_SETTLEMENT' | 'SETTLED',
  room?: { roomNumber: string; roomType: string }
): string {
  switch (status) {
    case 'ADMITTED':
      return room ? admittedStatus(room) : 'IPD Hospitalized';
    case 'PENDING_SETTLEMENT':
      return CARE_STATUS.pendingSettlement;
    case 'SETTLED':
      return CARE_STATUS.settled;
    default:
      return CARE_STATUS.outpatient;
  }
}

export function isHospitalized(status?: string): boolean {
  return String(status ?? '').includes('IPD Hospitalized');
}

/** Discharged, with the bill still to be paid. */
export function isPendingSettlement(status?: string): boolean {
  const text = String(status ?? '').toUpperCase();
  return text.includes('DISCHARGED') && !text.includes('SETTLED');
}

/** A short form of the status for lists: "In Room 103", "Discharged, bill due". */
export function shortStatus(status: string): string {
  const room = /Room\s+([^(]+?)\s*\(/.exec(status)?.[1];
  if (isHospitalized(status)) return room ? `In Room ${room}` : 'Admitted';
  if (isPendingSettlement(status)) return 'Discharged, bill due';
  if (status === CARE_STATUS.settled) return 'Discharged';
  return status === CARE_STATUS.outpatient ? 'Outpatient' : status;
}

export function calculateAge(dob: string | undefined, today: Date = new Date()): number | null {
  const birth = parseDate(dob);
  if (!birth || birth > today) return null;
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
  return today.getFullYear() - birth.getFullYear() - (hadBirthday ? 0 : 1);
}

export interface PatientInput {
  fullName: string;
  phone: string;
  gender: string;
  email?: string;
  dob?: string;
  /** Readings taken on arrival. */
  vitals?: Readings;
}

export function createPatient(input: PatientInput, existing: Pick<Patient, 'uhid'>[], now: Date = new Date()): Patient {
  const fullName = input.fullName.trim().replace(/\s+/g, ' ');
  const phone = input.phone.trim();
  if (!fullName || !phone) throw new AppError('Patient full name and phone number are required.');
  return {
    id: newId('pat'),
    fullName,
    uhid: nextNumber(`UHID-${now.getFullYear()}-`, existing.map((patient) => patient.uhid), 4),
    gender: input.gender.toUpperCase(),
    phone,
    email: input.email?.trim() ?? '',
    dob: input.dob || undefined,
    age: calculateAge(input.dob, now) ?? undefined,
    careStatus: CARE_STATUS.outpatient,
  };
}

/** Matches name, UHID or phone. An empty search returns everyone. */
export function searchPatients(patients: Patient[], query: string): Patient[] {
  const text = query.trim().toLowerCase();
  if (!text) return patients;
  return patients.filter((patient) =>
    [patient.fullName, patient.uhid, patient.phone].some((value) =>
      String(value ?? '').toLowerCase().includes(text)
    )
  );
}
