import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { Appointment } from './logic';

export const appointmentStore = createCollection<Appointment>(KEYS.appointments);
