import type { Policy } from '../claims/types';

export interface Patient {
  id: string;
  fullName: string;
  uhid: string;
  gender: string;
  phone: string;
  email?: string;
  dob?: string;
  age?: number;
  careStatus: string;
  admissionDate?: string;
  /** End of the latest stay, once discharged. */
  dischargedAt?: string;
  insurance?: Policy;
}

export interface RxLine {
  id: string;
  medicineName: string;
  dosage: string;
  timing: string;
  durationDays: string;
  anupana: string;
}

export interface Consultation {
  id: string;
  date: string;
  time: string;
  bp: string;
  temperature: string;
  pulse: string;
  weight: string;
  respRate: string;
  complaints: string;
  historyOfPresentIllness: string;
  naadiPariksha: string;
  prakriti: string;
  agni: string;
  diagnosis: string;
  pathyaFollow: string;
  prescriptions: RxLine[];
  attendingPhysician: string;
}
