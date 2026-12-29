import { request } from '@/lib/apiClient';
import { apiCollection } from '@/lib/collection';
import type { DietPlan, DietPlanInput, PatientDiet, PrescribeInput } from './logic';

export const dietPlanStore = apiCollection<DietPlan, DietPlanInput, DietPlanInput>('diet-plans');

export const patientDietStore = {
  list: (patientId: string) => request<PatientDiet[]>('GET', `patients/${encodeURIComponent(patientId)}/diets`),
  prescribe: (patientId: string, input: PrescribeInput) =>
    request<PatientDiet>('POST', `patients/${encodeURIComponent(patientId)}/diets`, input),
  stop: (id: string) => request<PatientDiet>('PATCH', `patient-diets/${encodeURIComponent(id)}`, { stop: true }),
};
