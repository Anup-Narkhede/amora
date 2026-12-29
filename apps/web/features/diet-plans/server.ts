import type { DietPlan as PlanRow, PatientDiet as PatientDietRow, Prisma } from '@prisma/client';
import { z } from 'zod';
import { addDays, todayLocal } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { createDiet, MEAL_STOPPED } from '../ipd/logic';
import type { DuplicateMeal } from '../ipd/types';
import { listDishes, listMealTimes } from '../menus/server';
import { isHospitalized } from '../patients/logic';
import { getPatient } from '../patients/server';
import { checkNoOverlap, checkPlan, endOf, isCurrent, type DietPlan, type PatientDiet, type PlanMeal } from './logic';

const meals = z
  .array(
    z.strictObject({
      day: z.number().describe('1 for the first day'),
      mealTimeId: text,
      dishId: text.describe('Empty when directives says what to prepare'),
      directives: text.default(''),
    })
  )
  .max(1000);
export const dietPlanInput = z.strictObject({ name: text, days: z.number(), advice: text.default(''), meals });
export const prescribeInput = z.strictObject({
  ...dietPlanInput.shape,
  startDate: isoDate,
  acceptDuplicates: z.boolean().default(false).describe('Order meals even where the patient already has one'),
});
export const stopInput = z.strictObject({ stop: z.literal(true) });

const asJson = (value: PlanMeal[]) => value as unknown as Prisma.InputJsonArray;

// ---- Saved plans

const toPlan = ({ id, name, days, advice, meals }: PlanRow): DietPlan => ({
  id, name, days, advice, meals: meals as unknown as PlanMeal[],
});

export async function listDietPlans(db: Db, hospitalId: string): Promise<DietPlan[]> {
  return (await db.dietPlan.findMany({ where: { hospitalId }, orderBy: { name: 'asc' } })).map(toPlan);
}

/** Checks a saved plan, whose name must be its own. */
async function checkSaved(db: Db, hospitalId: string, input: z.infer<typeof dietPlanInput>, id?: string) {
  const plan = checkPlan(input, await listMealTimes(db, hospitalId), await listDishes(db, hospitalId));
  const taken = (await listDietPlans(db, hospitalId)).some((other) => other.id !== id && other.name.toLowerCase() === plan.name.toLowerCase());
  if (taken) throw new AppError(`"${plan.name}" already exists.`);
  return { ...plan, meals: asJson(plan.meals) };
}

export async function addDietPlan(db: Db, hospitalId: string, input: z.infer<typeof dietPlanInput>): Promise<DietPlan> {
  return toPlan(await db.dietPlan.create({ data: { ...(await checkSaved(db, hospitalId, input)), id: newId('plan'), hospitalId } }));
}

export async function changeDietPlan(db: Db, hospitalId: string, id: string, input: z.infer<typeof dietPlanInput>): Promise<DietPlan> {
  if (!(await db.dietPlan.findFirst({ where: { id, hospitalId } }))) throw notFound('The diet plan');
  return toPlan(await db.dietPlan.update({ where: { id }, data: await checkSaved(db, hospitalId, input, id) }));
}

export async function removeDietPlan(db: Db, hospitalId: string, id: string): Promise<void> {
  const { count } = await db.dietPlan.deleteMany({ where: { id, hospitalId } });
  if (count === 0) throw notFound('The diet plan');
}

// ---- Prescribed to a patient

function toPatientDiet(row: PatientDietRow): PatientDiet {
  const startDate = fromDbDate(row.startDate);
  return {
    id: row.id,
    patientId: row.patientId,
    name: row.name,
    days: row.days,
    advice: row.advice,
    meals: row.meals as unknown as PlanMeal[],
    doctorName: row.doctorName,
    startDate,
    endDate: endOf(startDate, row.days),
    isForKitchen: row.isForKitchen,
    stoppedOn: row.stoppedOn ? fromDbDate(row.stoppedOn) : undefined,
  };
}

export async function listPatientDiets(db: Db, patientId: string): Promise<PatientDiet[]> {
  return (await db.patientDiet.findMany({ where: { patientId }, ...newestFirst })).map(toPatientDiet);
}

/**
 * Prescribes a plan. For an admitted patient every meal is ordered straight away for its own day, so the
 * kitchen sees each one when it's due. At home the plan is only followed and printed.
 */
export async function prescribeDiet(
  db: Db,
  hospitalId: string,
  patientId: string,
  input: z.infer<typeof prescribeInput>,
  doctorName: string
): Promise<PatientDiet> {
  const patient = await getPatient(db, hospitalId, patientId);
  const today = todayLocal();
  if (input.startDate < today) throw new AppError("A diet plan can't start in the past.");
  const [mealTimes, dishes] = [await listMealTimes(db, hospitalId), await listDishes(db, hospitalId)];
  const plan = checkPlan(input, mealTimes, dishes);
  checkNoOverlap(input.startDate, plan.days, await listPatientDiets(db, patient.id));

  // Made for patients at home too: it refuses dishes that are switched off.
  const orders = plan.meals.map((meal) =>
    createDiet(
      {
        mealTime: { id: meal.mealTimeId, name: meal.meal },
        dish: dishes.find((dish) => dish.id === meal.dishId),
        directives: meal.directives,
        note: plan.advice,
        date: addDays(input.startDate, meal.day - 1),
      },
      today
    )
  );
  const isForKitchen = isHospitalized(patient.careStatus);
  if (isForKitchen && !input.acceptDuplicates) {
    const existing = await db.diet.findMany({
      where: {
        patientId: patient.id,
        status: { not: MEAL_STOPPED },
        servedOn: { gte: toDbDate(input.startDate), lte: toDbDate(endOf(input.startDate, plan.days)) },
      },
      orderBy: { servedOn: 'asc' },
    });
    const wanted = new Set(orders.map((order) => `${order.servedOn}/${order.mealTimeId}`));
    const duplicates: DuplicateMeal[] = existing
      .filter((meal) => wanted.has(`${fromDbDate(meal.servedOn)}/${meal.mealTimeId}`))
      .map((meal) => ({ patientId: patient.id, patientName: patient.fullName, meal: `${meal.meal}, ${fromDbDate(meal.servedOn)}`, directives: meal.directives }));
    if (duplicates.length > 0) throw new AppError('Some of these meals are already ordered. Confirm to order them as well.', 409, { duplicates });
  }

  const row = await db.patientDiet.create({
    data: {
      ...plan,
      id: newId('diet-plan'),
      hospitalId,
      patientId: patient.id,
      startDate: toDbDate(input.startDate),
      meals: asJson(plan.meals),
      doctorName,
      isForKitchen,
    },
  });
  if (isForKitchen) {
    await db.diet.createMany({
      data: orders.map(({ servedOn, ...order }) => ({
        ...order, hospitalId, patientId: patient.id, patientDietId: row.id, servedOn: toDbDate(servedOn),
      })),
    });
  }
  return toPatientDiet(row);
}

/** Stops a plan from today on. Meals already delivered stay as they are. */
export async function stopDiet(db: Db, hospitalId: string, id: string): Promise<PatientDiet> {
  const row = await db.patientDiet.findFirst({ where: { id, hospitalId } });
  if (!row) throw notFound('The diet plan');
  const today = todayLocal();
  if (!isCurrent(toPatientDiet(row), today)) throw new AppError('This diet plan has already ended.');
  await db.diet.updateMany({
    where: { patientDietId: id, status: { not: 'Delivered' }, servedOn: { gte: toDbDate(today) } },
    data: { status: MEAL_STOPPED },
  });
  return toPatientDiet(await db.patientDiet.update({ where: { id }, data: { stoppedOn: toDbDate(today), isForKitchen: false } }));
}
