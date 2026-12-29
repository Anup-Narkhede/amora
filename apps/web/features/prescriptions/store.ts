import { apiCollection } from '@/lib/collection';
import type { Prescription, PrescriptionInput } from './logic';

export const prescriptionStore = apiCollection<Prescription, PrescriptionInput & { patientId: string }>(
  'prescriptions'
);
