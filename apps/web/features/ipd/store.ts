import { request } from '@/lib/apiClient';
import type { Patient } from '../patients/types';
import type { Room } from '../rooms/types';
import type { CareRecord, Diet, MealOrder, MealOrderInput, Readings, SoapNote, Therapy, Vitals } from './types';

const forPatient = (patientId: string, path: string) => `patients/${encodeURIComponent(patientId)}/${path}`;

export const careStore = {
  get: (patientId: string) => request<CareRecord>('GET', forPatient(patientId, 'care')),
  listVitals: (patientId: string) => request<Vitals[]>('GET', forPatient(patientId, 'vitals')),
  addVitals: (patientId: string, input: Readings) =>
    request<Vitals>('POST', forPatient(patientId, 'vitals'), input),
  addTherapy: (patientId: string, input: { treatmentId: string; procedure: string; price: number; therapist: string }) =>
    request<Therapy>('POST', forPatient(patientId, 'therapies'), input),
  addSoapNote: (patientId: string, input: Pick<SoapNote, 'note'>) =>
    request<SoapNote>('POST', forPatient(patientId, 'soap-notes'), input),
  admit: (patientId: string, roomId: string, vitals?: Readings) =>
    request<{ patient: Patient; room: Room }>('POST', forPatient(patientId, 'admission'), { roomId, vitals }),
  discharge: (patientId: string) => request<Patient>('DELETE', forPatient(patientId, 'admission')),
};

export const mealOrderStore = {
  create: (input: MealOrderInput) => request<MealOrder[]>('POST', 'meal-orders', input),
  /** One day's meals, or all of them with null. */
  list: (isoDate: string | null) =>
    request<MealOrder[]>('GET', isoDate ? `meal-orders?date=${isoDate}` : 'meal-orders'),
  setStatus: (id: string, status: string) =>
    request<Diet>('PATCH', `meal-orders/${encodeURIComponent(id)}`, { status }),
};
