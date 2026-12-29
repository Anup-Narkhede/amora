import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { Prescription } from './logic';

export const prescriptionStore = createCollection<Prescription>(KEYS.prescriptions);
