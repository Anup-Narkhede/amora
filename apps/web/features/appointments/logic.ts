import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';

export interface Appointment {
  id: string;
  patientId?: string;
  patientName: string;
  uhid: string;
  appointmentType: string;
  date: string;
  timeSlot: string;
  therapistOrDoctor: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
}

export interface AppointmentInput {
  appointmentType: string;
  date: string;
  timeSlot: string;
  therapistOrDoctor: string;
  notes: string;
}

export function createAppointment(
  input: AppointmentInput,
  patient?: Pick<Patient, 'id' | 'fullName' | 'uhid'>
): Appointment {
  if (!input.date) throw new AppError('Please choose an appointment date.');
  return {
    id: newId('apt'),
    patientId: patient?.id ?? '',
    patientName: patient?.fullName ?? 'Walk-in Patient',
    uhid: patient?.uhid ?? 'PAT-WALKIN',
    appointmentType: input.appointmentType,
    date: input.date,
    timeSlot: input.timeSlot,
    therapistOrDoctor: input.therapistOrDoctor.trim() || 'Attending Physician',
    status: 'SCHEDULED',
    notes: input.notes.trim(),
  };
}
