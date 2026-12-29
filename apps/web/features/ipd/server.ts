import type { Diet as DietRow, SoapNote as SoapRow, Therapy as TherapyRow, Vitals as VitalsRow } from '@prisma/client';
import { z } from 'zod';
import { formatDate, formatTime, todayLocal } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { getDish, listMealTimes } from '../menus/server';
import { isHospitalized } from '../patients/logic';
import { getPatient, listPatients, patientInput } from '../patients/server';
import type { Patient } from '../patients/types';
import { checkAdmission } from '../rooms/logic';
import { getRoom } from '../rooms/server';
import type { Room } from '../rooms/types';
import { createDiet, createSoapNote, createTherapy, createVitals, DIET_STATUSES, hasReadings, MEAL_STOPPED } from './logic';
import type { CareRecord, Diet, DuplicateMeal, MealOrder, SoapNote, Therapy, Vitals } from './types';

const toVitals = ({ id, bp, temp, pulse, spo2, weight, respRate, nurse, createdAt }: VitalsRow): Vitals => ({
  id, bp, temp, pulse, spo2, weight, respRate, nurse,
  date: `${formatDate(createdAt)} ${formatTime(createdAt)}`,
});
const toDiet = ({ id, meal, directives, details, note, status, servedOn, price, gstRate, sacCode, invoiceId }: DietRow): Diet => ({
  id, meal, directives, details, note, status, sacCode,
  servedOn: fromDbDate(servedOn),
  price: price.toNumber(),
  gstRate: gstRate.toNumber(),
  isBilled: invoiceId !== null,
  date: formatDate(servedOn),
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
    db.diet.findMany({ where, orderBy: [{ servedOn: 'desc' }, { createdAt: 'desc' }] }),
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

export const vitalsInput = z.object({ bp: text, temp: text, pulse: text, spo2: text, weight: text.default(''), respRate: text.default('') });
export const mealOrderInput = z.strictObject({
  patientIds: z.array(text).min(1, 'choose at least one patient').max(200),
  mealTimeId: text,
  dishId: text.describe('Empty when directives says what to prepare'),
  directives: text.default(''),
  price: z.number().default(0).describe('Rupees, for what was typed. A dish has its own price.'),
  note: text.default(''),
  date: isoDate,
  acceptedPatientIds: z.array(text).max(200).default([]).describe('Patients who may get a second order for the same meal'),
});
export const newPatientInput = patientInput.extend({ vitals: vitalsInput.optional().describe('Readings taken on arrival') });
export const therapyInput = z.strictObject({
  treatmentId: text.describe('From the price list, which sets the name, price and GST. Empty for something else.'),
  procedure: text.default('').describe('The name, when it is not on the price list'),
  price: z.number().default(0).describe('Rupees, when it is not on the price list'),
  therapist: text,
});
export const soapInput = z.object({ note: text });

type Owner = { hospitalId: string; patientId: string };

export async function listVitals(db: Db, patientId: string): Promise<Vitals[]> {
  return (await db.vitals.findMany({ where: { patientId }, ...newestFirst })).map(toVitals);
}

export async function addVitals(db: Db, owner: Owner, input: z.infer<typeof vitalsInput>, nurse: string) {
  const { date: _, ...data } = createVitals({ ...input, nurse });
  return toVitals(await db.vitals.create({ data: { ...data, ...owner } }));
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

export const admissionInput = z.object({
  roomId: text,
  vitals: vitalsInput.optional().describe('Readings taken on arrival'),
});

/** Puts the patient in a free bed. */
export async function admitToRoom(
  db: Db,
  hospitalId: string,
  patientId: string,
  { roomId, vitals }: z.infer<typeof admissionInput>,
  nurse: string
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
  if (vitals && hasReadings(vitals)) await addVitals(db, { hospitalId, patientId: patient.id }, vitals, nurse);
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
  await db.diet.updateMany({
    where: { patientId: patient.id, status: { not: 'Delivered' }, servedOn: { gte: toDbDate(todayLocal()) } },
    data: { status: MEAL_STOPPED },
  });
  // A diet plan carries on at home, without the kitchen.
  await db.patientDiet.updateMany({ where: { patientId: patient.id, isForKitchen: true }, data: { isForKitchen: false } });
  await db.patient.update({ where: { id: patient.id }, data: { careStatus: 'PENDING_SETTLEMENT' } });
  return getPatient(db, hospitalId, patient.id);
}

const toMealOrder = (row: DietRow, patient: Patient): MealOrder => ({
  ...toDiet(row), patientId: patient.id, patientName: patient.fullName, roomInfo: patient.careStatus,
});

/**
 * Orders one meal for one or more admitted patients: all of them, or none. Patients who already have an
 * order for that meal and day are reported first, and get another only if that was accepted.
 */
export async function orderMeals(db: Db, hospitalId: string, input: z.infer<typeof mealOrderInput>): Promise<MealOrder[]> {
  const mealTime = (await listMealTimes(db, hospitalId)).find((time) => time.id === input.mealTimeId);
  if (!mealTime) throw notFound('The meal time');
  const dish = input.dishId ? await getDish(db, hospitalId, input.dishId) : undefined;
  const wanted = new Set(input.patientIds);
  const patients = (await listPatients(db, hospitalId)).filter((patient) => wanted.has(patient.id));
  if (patients.length !== wanted.size) throw notFound('A patient');
  const notAdmitted = patients.filter((patient) => !isHospitalized(patient.careStatus));
  if (notAdmitted.length > 0) {
    throw new AppError(`Only admitted patients can be given meals. Not admitted: ${notAdmitted.map((patient) => patient.fullName).join(', ')}.`);
  }
  const { servedOn, ...meal } = createDiet({ ...input, mealTime, dish }, todayLocal());

  const existing = await db.diet.findMany({
    where: { patientId: { in: [...wanted] }, mealTimeId: mealTime.id, servedOn: toDbDate(servedOn), status: { not: MEAL_STOPPED } },
    orderBy: { createdAt: 'asc' },
  });
  const duplicates: DuplicateMeal[] = existing.map(({ patientId, meal: name, directives }) => ({
    patientId, patientName: patients.find((patient) => patient.id === patientId)!.fullName, meal: name, directives,
  }));
  if (duplicates.some((item) => !input.acceptedPatientIds.includes(item.patientId))) {
    throw new AppError('Some of these patients already have this meal on that day. Confirm to order another.', 409, { duplicates });
  }
  const orders: MealOrder[] = [];
  for (const patient of patients) {
    const data = { ...meal, id: newId('diet'), hospitalId, patientId: patient.id, servedOn: toDbDate(servedOn) };
    orders.push(toMealOrder(await db.diet.create({ data }), patient));
  }
  return orders;
}

/**
 * Meals for everyone currently admitted, for one day or (with null) all days, in the order they're served.
 * Meals stopped by a discharge are included from today on, so the kitchen sees that they're off.
 */
export async function listMealOrders(db: Db, hospitalId: string, date: string | null): Promise<MealOrder[]> {
  const byId = new Map((await listPatients(db, hospitalId)).map((patient) => [patient.id, patient]));
  const inpatients = [...byId.values()].filter((patient) => isHospitalized(patient.careStatus)).map((patient) => patient.id);
  const rows = await db.diet.findMany({
    where: {
      hospitalId,
      servedOn: date ? toDbDate(date) : undefined,
      OR: [{ patientId: { in: inpatients } }, { status: MEAL_STOPPED, servedOn: { gte: toDbDate(todayLocal()) } }],
    },
    orderBy: [{ servedOn: 'desc' }, { mealTime: { position: 'asc' } }, { createdAt: 'desc' }],
  });
  return rows.map((row) => toMealOrder(row, byId.get(row.patientId)!));
}

export const mealStatusInput = z.object({ status: z.enum(DIET_STATUSES) });

export async function setMealStatus(db: Db, hospitalId: string, id: string, status: string): Promise<Diet> {
  const order = await db.diet.findFirst({ where: { id, hospitalId } });
  if (!order) throw notFound('The meal order');
  if (order.status === MEAL_STOPPED) throw new AppError('This meal was stopped: the patient was discharged, or a doctor stopped the diet plan.');
  return toDiet(await db.diet.update({ where: { id }, data: { status } }));
}
