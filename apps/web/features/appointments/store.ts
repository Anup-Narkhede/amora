import { apiCollection } from '@/lib/collection';
import type { Appointment, AppointmentInput } from './logic';

export const appointmentStore = apiCollection<
  Appointment,
  AppointmentInput,
  AppointmentInput | { status: Appointment['status']; acceptedClashes?: string[] }
>('appointments');
