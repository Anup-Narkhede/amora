import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { fromDbDate, newestFirst, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { calculateAge } from '../patients/logic';
import { getPatient } from '../patients/server';
import { createPrescription, type Medication, type Prescription } from './logic';

const withPatient = { patient: true } as const satisfies Prisma.PrescriptionInclude;

function toPrescription(row: Prisma.PrescriptionGetPayload<{ include: typeof withPatient }>): Prescription {
  const { patient } = row;
  return {
    id: row.id,
    patientId: patient.id,
    patientName: patient.fullName,
    patient: {
      id: patient.id,
      name: patient.fullName,
      age: patient.dob ? calculateAge(fromDbDate(patient.dob)) ?? undefined : undefined,
      gender: patient.gender,
      uhid: patient.uhid,
    },
    doctorName: row.doctorName,
    diagnosis: row.diagnosis,
    medications: row.medications as unknown as Medication[],
    instructions: row.instructions,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listPrescriptions(db: Db, hospitalId: string): Promise<Prescription[]> {
  const rows = await db.prescription.findMany({ where: { hospitalId }, include: withPatient, ...newestFirst });
  return rows.map(toPrescription);
}

export const prescriptionInput = z.object({
  patientId: text,
  doctorName: text,
  diagnosis: text,
  instructions: text,
  medications: z
    .array(
      z.object({
        id: text,
        medicineName: text,
        dosageForm: text,
        dosage: text,
        timing: text,
        durationDays: z.coerce.number(),
      })
    )
    .max(100),
});

export async function addPrescription(
  db: Db,
  hospitalId: string,
  { patientId, ...input }: z.infer<typeof prescriptionInput>
): Promise<Prescription> {
  const patient = patientId ? await getPatient(db, hospitalId, patientId) : undefined;
  const { id, doctorName, diagnosis, medications, instructions, ...rest } = createPrescription(input, patient);
  return toPrescription(
    await db.prescription.create({
      data: {
        id,
        hospitalId,
        patientId: rest.patientId,
        doctorName,
        diagnosis,
        instructions,
        medications: medications as unknown as Prisma.InputJsonArray,
      },
      include: withPatient,
    })
  );
}
