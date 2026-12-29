import type { Diet as DietRow, SoapNote as SoapRow, Therapy as TherapyRow, Vitals as VitalsRow } from '@prisma/client';
import { z } from 'zod';
import { formatDate, formatTime, isSameDay } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { newestFirst, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { isHospitalized } from '../patients/logic';
import { getPatient, listPatients } from '../patients/server';
import type { Patient } from '../patients/types';
import { checkAdmission } from '../rooms/logic';
import { getRoom } from '../rooms/server';
import type { Room } from '../rooms/types';
import { createDiet, createSoapNote, createTherapy, createVitals, DIET_STATUSES } from './logic';
import type { CareRecord, Diet, MealOrder, SoapNote, Therapy, Vitals } from './types';

const toVitals = ({ id, bp, temp, pulse, spo2, nurse, createdAt }: VitalsRow): Vitals => ({
  id, bp, temp, pulse, spo2, nurse,
  date: `${formatDate(createdAt)} ${formatTime(createdAt)}`,
});
const toDiet = ({ id, meal, directives, status, createdAt }: DietRow): Diet => ({
  id, meal, directives, status,
  date: formatDate(createdAt),
});
const toTherapy = ({ id, procedure, therapist, price, gstRate, sacCode, status, invoiceId, createdAt }: TherapyRow): Therapy => ({
  id, procedure, therapist, sacCode, status,
  price: price.toString(),
  gstRate: gstRate.toNumber(),
  isBilled: invoiceId !== null,
  date: formatDate(createdAt),
});
const toSoapNote = ({ id, note, physician, createdAt }: SoapRow): SoapNote => ({
  id, note, physician,
  date: `${formatDate(createdAt)} at ${formatTime(createdAt)}`,
});

export async function listTherapies(db: Db, patientId: string): Promise<Therapy[]> {
  return (await db.therapy.findMany({ where: { patientId }, ...newestFirst })).map(toTherapy);
}

export async function getCareRecord(db: Db, patientId: string): Promise<CareRecord> {
  const where = { patientId };
  const [vitals, diets, therapies, soapNotes] = await Promise.all([
    db.vitals.findMany({ where, ...newestFirst }),
    db.diet.findMany({ where, ...newestFirst }),
    listTherapies(db, patientId),
    db.soapNote.findMany({ where, ...newestFirst }),
  ]);
  return {
    vitals: vitals.map(toVitals),
    diets: diets.map(toDiet),
    therapies,
    soapNotes: soapNotes.map(toSoapNote),
  };
}

export const vitalsInput = z.object({ bp: text, temp: text, pulse: text, spo2: text });
export const dietInput = z.object({ meal: text, directives: text });
export const therapyInput = z.strictObject({
  treatmentId: text.describe('From the price list, which sets the name, price and GST. Empty for something else.'),
  procedure: text.default('').describe('The name, when it is not on the price list'),
  price: z.number().default(0).describe('Rupees, when it is not on the price list'),
  therapist: text,
});
export const soapInput = z.object({ note: text });

type Owner = { hospitalId: string; patientId: string };

export async function addVitals(db: Db, owner: Owner, input: z.infer<typeof vitalsInput>, nurse: string) {
  const { date: _, ...data } = createVitals({ ...input, nurse });
  return toVitals(await db.vitals.create({ data: { ...data, ...owner } }));
}

export async function addDiet(db: Db, owner: Owner, input: z.infer<typeof dietInput>) {
  const { date: _, ...data } = createDiet(input.meal, input.directives);
  return toDiet(await db.diet.create({ data: { ...data, ...owner } }));
}

export async function addTherapy(db: Db, owner: Owner, input: z.infer<typeof therapyInput>) {
  const treatment = input.treatmentId
    ? await db.treatment.findFirst({ where: { id: input.treatmentId, hospitalId: owner.hospitalId } })
    : undefined;
  if (treatment === null) throw notFound('The treatment');
  const given = treatment
    ? { name: treatment.treatmentName, price: treatment.price.toNumber(), gstRate: treatment.gstRate.toNumber(), sacCode: treatment.sacCode }
    : { name: input.procedure, price: input.price, gstRate: 0, sacCode: '' };
  const { date: _, isBilled: __, ...data } = createTherapy(given, input.therapist);
  return toTherapy(await db.therapy.create({ data: { ...data, ...owner } }));
}

export async function addSoapNote(db: Db, owner: Owner, input: z.infer<typeof soapInput>, physician: string) {
  const { date: _, ...data } = createSoapNote(input.note, physician);
  return toSoapNote(await db.soapNote.create({ data: { ...data, ...owner } }));
}

export const admissionInput = z.object({ roomId: text });

/** Puts the patient in a free bed. */
export async function admitToRoom(
  db: Db,
  hospitalId: string,
  patientId: string,
  roomId: string
): Promise<{ patient: Patient; room: Room }> {
  const patient = await getPatient(db, hospitalId, patientId);
  if (isHospitalized(patient.careStatus)) throw new AppError(`${patient.fullName} is already admitted.`);
  if (!roomId) throw new AppError('Please select a valid room or ward.');
  const room = await getRoom(db, hospitalId, roomId);
  checkAdmission(room, patient);
  await db.admission.create({
    data: { hospitalId, patientId: patient.id, roomId, roomNumber: room.roomNumber, roomType: room.roomType },
  });
  await db.patient.update({ where: { id: patient.id }, data: { careStatus: 'ADMITTED' } });
  return {
    patient: await getPatient(db, hospitalId, patient.id),
    room: await getRoom(db, hospitalId, roomId),
  };
}

/** Ends the stay, which frees the bed, and moves the patient to billing. */
export async function dischargePatient(db: Db, hospitalId: string, patientId: string): Promise<Patient> {
  const patient = await getPatient(db, hospitalId, patientId);
  if (!isHospitalized(patient.careStatus)) throw new AppError(`${patient.fullName} is not currently admitted.`);
  await db.admission.updateMany({
    where: { patientId: patient.id, dischargedAt: null },
    data: { dischargedAt: new Date() },
  });
  await db.patient.update({ where: { id: patient.id }, data: { careStatus: 'PENDING_SETTLEMENT' } });
  return getPatient(db, hospitalId, patient.id);
}

/** Meals for everyone currently admitted, for one day or (with null) all days. */
export async function listMealOrders(db: Db, hospitalId: string, isoDate: string | null): Promise<MealOrder[]> {
  const inpatients = (await listPatients(db, hospitalId)).filter((patient) => isHospitalized(patient.careStatus));
  const byId = new Map(inpatients.map((patient) => [patient.id, patient]));
  const rows = await db.diet.findMany({ where: { patientId: { in: [...byId.keys()] } }, ...newestFirst });
  return rows
    .map((row) => {
      const patient = byId.get(row.patientId)!;
      return { ...toDiet(row), patientId: patient.id, patientName: patient.fullName, roomInfo: patient.careStatus };
    })
    .filter((order) => isoDate === null || isSameDay(order.date, isoDate));
}

export const mealStatusInput = z.object({ status: z.enum(DIET_STATUSES) });

export async function setMealStatus(db: Db, hospitalId: string, id: string, status: string): Promise<Diet> {
  if (!(await db.diet.findFirst({ where: { id, hospitalId } }))) throw notFound('The meal order');
  return toDiet(await db.diet.update({ where: { id }, data: { status } }));
}
