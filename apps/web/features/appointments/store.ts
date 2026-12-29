import { apiCollection } from '@/lib/collection';
import type { Appointment, AppointmentInput } from './logic';

export const appointmentStore = apiCollection<
  Appointment,
  AppointmentInput & { patientId: string },
  Pick<Appointment, 'status'>
>('appointments');
