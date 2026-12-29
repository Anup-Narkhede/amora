import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';

export interface Medication {
  id: string;
  medicineName: string;
  dosageForm: string;
  dosage: string;
  timing: string;
  durationDays: number;
}

export interface Prescription {
  id: string;
  patientId: string;
  patientName: string;
  patient?: { id: string; name: string; age?: number; gender?: string; uhid?: string };
  doctorName: string;
  diagnosis: string;
  medications: Medication[];
  instructions: string;
  createdAt: string;
}

export function blankMedication(): Medication {
  return {
    id: newId('rx-line'),
    medicineName: '',
    dosageForm: 'Vati / Tablet',
    dosage: '1-0-1',
    timing: 'After Meals with warm water',
    durationDays: 15,
  };
}

export interface PrescriptionInput {
  doctorName: string;
  diagnosis: string;
  instructions: string;
  medications: Medication[];
}

export function createPrescription(
  input: PrescriptionInput,
  patient: Patient | undefined,
  now: Date = new Date()
): Prescription {
  if (!patient) throw new AppError('Please select a registered patient before issuing a prescription.');
  const doctorName = input.doctorName.trim();
  const diagnosis = input.diagnosis.trim();
  if (!doctorName || !diagnosis) {
    throw new AppError('Attending physician and clinical diagnosis are required.');
  }
  const medications = input.medications
    .filter((medication) => medication.medicineName.trim())
    .map((medication) => ({
      ...medication,
      medicineName: medication.medicineName.trim(),
      dosage: medication.dosage.trim() || '1-0-1',
      timing: medication.timing.trim() || 'After Meals',
      durationDays: Math.max(1, Number(medication.durationDays) || 1),
    }));
  if (medications.length === 0) throw new AppError('Please enter at least one prescribed medicine name.');
  return {
    id: newId('rx'),
    patientId: patient.id,
    patientName: patient.fullName,
    patient: {
      id: patient.id,
      name: patient.fullName,
      age: patient.age,
      gender: patient.gender,
      uhid: patient.uhid,
    },
    doctorName,
    diagnosis,
    medications,
    instructions: input.instructions.trim(),
    createdAt: now.toISOString(),
  };
}
