import type { Consultation as ConsultationRow, Prisma } from '@prisma/client';
import { z } from 'zod';
import { formatDate, formatTime } from '@/lib/dates';
import { notFound } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { toPolicy } from '../claims/server';
import { calculateAge, careStatusText, createPatient } from './logic';
import type { Consultation, Patient } from './types';

const withLatestStay = {
  admissions: { orderBy: { admittedAt: 'desc' }, take: 1 },
  policy: { include: { insurer: true } },
} as const satisfies Prisma.PatientInclude;

export function toPatient({
  admissions: [stay],
  policy,
  ...row
}: Prisma.PatientGetPayload<{ include: typeof withLatestStay }>): Patient {
  const dob = row.dob ? fromDbDate(row.dob) : undefined;
  return {
    id: row.id,
    fullName: row.fullName,
    uhid: row.uhid,
    gender: row.gender,
    phone: row.phone,
    email: row.email,
    dob,
    age: calculateAge(dob) ?? undefined,
    careStatus: careStatusText(row.careStatus, stay),
    admissionDate: stay && formatDate(stay.admittedAt),
    dischargedAt: stay?.dischargedAt ? formatDate(stay.dischargedAt) : undefined,
    insurance: policy ? toPolicy(policy) : undefined,
  };
}

export async function listPatients(db: Db, hospitalId: string): Promise<Patient[]> {
  const rows = await db.patient.findMany({ where: { hospitalId }, include: withLatestStay, ...newestFirst });
  return rows.map(toPatient);
}

/** Finds a patient by ID or UHID, only within the given hospital. */
export async function getPatient(db: Db, hospitalId: string, idOrUhid: string): Promise<Patient> {
  const row = await db.patient.findFirst({
    where: { hospitalId, OR: [{ id: idOrUhid }, { uhid: idOrUhid }] },
    include: withLatestStay,
  });
  if (!row) throw notFound('The patient record');
  return toPatient(row);
}

export const patientInput = z.object({
  fullName: text,
  phone: text,
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  email: text.optional(),
  dob: z.union([isoDate, z.literal('')]).optional(),
});

export async function addPatient(db: Db, hospitalId: string, input: z.infer<typeof patientInput>): Promise<Patient> {
  const existing = await db.patient.findMany({ where: { hospitalId }, select: { uhid: true } });
  const { id, uhid, fullName, gender, phone, email, dob } = createPatient(input, existing);
  const row = await db.patient.create({
    data: { id, hospitalId, uhid, fullName, gender, phone, email, dob: dob ? toDbDate(dob) : null },
    include: withLatestStay,
  });
  return toPatient(row);
}

const toConsultation = ({ createdAt, hospitalId: _, patientId: __, ...row }: ConsultationRow): Consultation => ({
  ...row,
  prescriptions: row.prescriptions as unknown as Consultation['prescriptions'],
  date: formatDate(createdAt),
  time: formatTime(createdAt),
});

export async function listConsultations(db: Db, patientId: string): Promise<Consultation[]> {
  return (await db.consultation.findMany({ where: { patientId }, ...newestFirst })).map(toConsultation);
}

export const consultationInput = z.object({
  bp: text,
  temperature: text,
  pulse: text,
  weight: text,
  respRate: text,
  complaints: text,
  historyOfPresentIllness: text,
  naadiPariksha: text,
  prakriti: text,
  agni: text,
  diagnosis: text,
  pathyaFollow: text,
  attendingPhysician: text,
  prescriptions: z
    .array(
      z.object({ id: text, medicineName: text, dosage: text, timing: text, durationDays: text, anupana: text })
    )
    .max(100),
});

export async function addConsultation(
  db: Db,
  hospitalId: string,
  patientId: string,
  input: z.infer<typeof consultationInput>
): Promise<Consultation> {
  return toConsultation(
    await db.consultation.create({ data: { id: newId('consult'), hospitalId, patientId, ...input } })
  );
}
