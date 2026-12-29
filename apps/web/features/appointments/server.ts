import type { Appointment as AppointmentRow } from '@prisma/client';
import { z } from 'zod';
import { notFound } from '@/lib/errors';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { getPatient } from '../patients/server';
import { createAppointment, type Appointment } from './logic';

const toAppointment = ({ hospitalId: _, createdAt: __, ...row }: AppointmentRow): Appointment => ({
  ...row,
  patientId: row.patientId ?? undefined,
  date: fromDbDate(row.date),
});

export async function listAppointments(db: Db, hospitalId: string): Promise<Appointment[]> {
  return (await db.appointment.findMany({ where: { hospitalId }, ...newestFirst })).map(toAppointment);
}

export const appointmentInput = z.object({
  patientId: text,
  appointmentType: text,
  date: isoDate,
  timeSlot: text,
  therapistOrDoctor: text,
  notes: text,
});

export async function addAppointment(db: Db, hospitalId: string, input: z.infer<typeof appointmentInput>) {
  const patient = input.patientId ? await getPatient(db, hospitalId, input.patientId) : undefined;
  const appointment = createAppointment(input, patient);
  return toAppointment(
    await db.appointment.create({
      data: { ...appointment, hospitalId, patientId: patient?.id ?? null, date: toDbDate(appointment.date) },
    })
  );
}

export const appointmentChange = z.object({ status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']) });

export async function setAppointmentStatus(
  db: Db,
  hospitalId: string,
  id: string,
  { status }: z.infer<typeof appointmentChange>
) {
  if (!(await db.appointment.findFirst({ where: { id, hospitalId } }))) throw notFound('The appointment');
  return toAppointment(await db.appointment.update({ where: { id }, data: { status } }));
}
