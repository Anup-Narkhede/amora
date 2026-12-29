import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { notFound } from '@/lib/errors';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { getPatient } from '../patients/server';
import { createProtocol, logDayCompleted, type PanchakarmaSession } from './logic';

const withPatient = { patient: { select: { fullName: true } } } as const satisfies Prisma.PanchakarmaProtocolInclude;

const toProtocol = ({
  hospitalId: _,
  createdAt: __,
  patient,
  ...row
}: Prisma.PanchakarmaProtocolGetPayload<{ include: typeof withPatient }>): PanchakarmaSession => ({
  ...row,
  patientName: patient.fullName,
  startDate: fromDbDate(row.startDate),
});

export async function listProtocols(db: Db, hospitalId: string): Promise<PanchakarmaSession[]> {
  const rows = await db.panchakarmaProtocol.findMany({ where: { hospitalId }, include: withPatient, ...newestFirst });
  return rows.map(toProtocol);
}

export const protocolInput = z.object({
  patientId: text,
  therapyName: text,
  stage: text,
  therapistName: text,
  startDate: isoDate,
  totalDays: text,
  notes: text,
});

export async function addProtocol(
  db: Db,
  hospitalId: string,
  { patientId, ...input }: z.infer<typeof protocolInput>
): Promise<PanchakarmaSession> {
  const patient = patientId ? await getPatient(db, hospitalId, patientId) : undefined;
  const { patientName: _, startDate, ...protocol } = createProtocol(input, patient);
  return toProtocol(
    await db.panchakarmaProtocol.create({
      data: { ...protocol, hospitalId, startDate: toDbDate(startDate) },
      include: withPatient,
    })
  );
}

export const protocolChange = z.object({ dayCompleted: z.literal(true) });

export async function completeDay(db: Db, hospitalId: string, id: string): Promise<PanchakarmaSession> {
  const row = await db.panchakarmaProtocol.findFirst({ where: { id, hospitalId }, include: withPatient });
  if (!row) throw notFound('The therapy protocol');
  const { completedDays, status } = logDayCompleted(toProtocol(row));
  return toProtocol(
    await db.panchakarmaProtocol.update({ where: { id }, data: { completedDays, status }, include: withPatient })
  );
}
