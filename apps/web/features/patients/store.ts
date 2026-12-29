import { request } from '@/lib/apiClient';
import { apiCollection } from '@/lib/collection';
import type { PatientInput } from './logic';
import type { Consultation, Patient } from './types';

export const patientStore = {
  ...apiCollection<Patient, PatientInput>('patients'),
  /** By ID or UHID. Null when there is no such patient. */
  get: (id: string) =>
    request<Patient>('GET', `patients/${encodeURIComponent(id)}`).catch((error) => {
      if (error?.status === 404) return null;
      throw error;
    }),
};

export const consultationStore = (patientId: string) =>
  apiCollection<Consultation, Omit<Consultation, 'id' | 'date' | 'time'>>(`patients/${patientId}/consultations`);
