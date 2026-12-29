import { request } from '@/lib/apiClient';
import type { StaffLogin } from '../staff/types';
import type { HospitalInput, HospitalProfile } from './types';

export const hospitalStore = {
  /** Every hospital while developing; none once online, where a code is needed. */
  list: () => request<HospitalProfile[]>('GET', 'hospitals'),
  find: (code: string) => request<HospitalProfile[]>('GET', `hospitals?code=${encodeURIComponent(code)}`),
  create: (input: HospitalInput) => request<HospitalProfile>('POST', 'hospitals', input),
  listLogins: (hospitalId: string) =>
    request<StaffLogin[]>('GET', `hospitals/${encodeURIComponent(hospitalId)}/staff`),
};

const LAST = 'hms_last_hospital';
const KNOWN = 'hms_known_hospitals';
const CHANGED = 'knownHospitals';

/** The hospital the login page opens with. */
export const lastHospital = {
  get: () => localStorage.getItem(LAST),
  set: (hospitalId: string) => localStorage.setItem(LAST, hospitalId),
};

/** Hospitals this device has been set up for, so their code is typed only once. No patient data. */
export const knownHospitals = {
  /** As text, so React can tell whether it changed. */
  getText: () => localStorage.getItem(KNOWN) ?? '[]',
  parse: (text: string): HospitalProfile[] => {
    try {
      return JSON.parse(text);
    } catch {
      return [];
    }
  },
  add: (hospital: HospitalProfile) => {
    const others = knownHospitals.parse(knownHospitals.getText()).filter((item) => item.id !== hospital.id);
    localStorage.setItem(KNOWN, JSON.stringify([hospital, ...others]));
    window.dispatchEvent(new Event(CHANGED));
  },
  subscribe: (onChange: () => void) => {
    window.addEventListener(CHANGED, onChange);
    return () => window.removeEventListener(CHANGED, onChange);
  },
};
