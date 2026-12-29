import { request } from '@/lib/apiClient';
import type { StaffLogin } from '../staff/types';
import type { HospitalInput, HospitalProfile } from './types';

const LAST_HOSPITAL = 'hms_last_hospital';

export const hospitalStore = {
  list: () => request<HospitalProfile[]>('GET', 'hospitals'),
  create: (input: HospitalInput) => request<HospitalProfile>('POST', 'hospitals', input),
  listLogins: (hospitalId: string) =>
    request<StaffLogin[]>('GET', `hospitals/${encodeURIComponent(hospitalId)}/staff`),
};

/** The hospital the login page opens with. Only this choice is kept in the browser. */
export const lastHospital = {
  get: () => localStorage.getItem(LAST_HOSPITAL),
  set: (hospitalId: string) => localStorage.setItem(LAST_HOSPITAL, hospitalId),
};
