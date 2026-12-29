import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';

export interface PanchakarmaSession {
  id: string;
  patientId: string;
  patientName: string;
  therapyName: string;
  stage: string;
  therapistName: string;
  startDate: string;
  totalDays: number;
  completedDays: number;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED';
  notes: string;
}

export interface ProtocolInput {
  therapyName: string;
  stage: string;
  therapistName: string;
  startDate: string;
  totalDays: string;
  notes: string;
}

export function createProtocol(input: ProtocolInput, patient: Patient | undefined): PanchakarmaSession {
  if (!patient) throw new AppError('Please select a patient before assigning a therapy protocol.');
  if (!input.therapyName.trim()) throw new AppError('Say which therapy the course is for.');
  return {
    id: newId('pk'),
    patientId: patient.id,
    patientName: patient.fullName,
    therapyName: input.therapyName.trim(),
    stage: input.stage,
    therapistName: input.therapistName.trim() || 'Unassigned',
    startDate: input.startDate,
    totalDays: Math.max(1, Math.floor(Number(input.totalDays)) || 1),
    completedDays: 0,
    status: 'SCHEDULED',
    notes: input.notes.trim(),
  };
}

export function logDayCompleted(session: PanchakarmaSession): PanchakarmaSession {
  const totalDays = Math.max(1, Number(session.totalDays) || 1);
  const completedDays = Math.min((Number(session.completedDays) || 0) + 1, totalDays);
  return {
    ...session,
    totalDays,
    completedDays,
    status: completedDays >= totalDays ? 'COMPLETED' : 'IN_PROGRESS',
  };
}
