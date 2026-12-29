import type { Treatment as TreatmentRow } from '@prisma/client';
import { z } from 'zod';
import { notFound } from '@/lib/errors';
import { newestFirst, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { createTreatment, type Treatment } from './logic';

const toTreatment = ({ hospitalId: _, createdAt: __, price, gstRate, ...row }: TreatmentRow): Treatment => ({
  ...row,
  price: price.toString(),
  gstRate: gstRate.toNumber(),
});

export async function listTreatments(db: Db, hospitalId: string): Promise<Treatment[]> {
  return (await db.treatment.findMany({ where: { hospitalId }, ...newestFirst })).map(toTreatment);
}

export const treatmentInput = z.object({
  treatmentName: text,
  category: text,
  price: text,
  duration: text,
  description: text,
  gstRate: z.number().default(0),
  sacCode: text.default(''),
});

export async function addTreatment(db: Db, hospitalId: string, input: z.infer<typeof treatmentInput>) {
  return toTreatment(await db.treatment.create({ data: { ...createTreatment(input), hospitalId } }));
}

export async function removeTreatment(db: Db, hospitalId: string, id: string): Promise<void> {
  const { count } = await db.treatment.deleteMany({ where: { id, hospitalId } });
  if (count === 0) throw notFound('The treatment');
}
