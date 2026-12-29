import type { Dish as DishRow } from '@prisma/client';
import { z } from 'zod';
import { AppError, notFound } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { checkDish, checkMealTime, DEFAULT_MEAL_TIMES, type Dish, type MealTime } from './logic';

// ---- Meal times

export const addDefaultMealTimes = (db: Db, hospitalId: string) =>
  db.mealTime.createMany({ data: DEFAULT_MEAL_TIMES.map((name, position) => ({ id: newId('meal'), hospitalId, name, position })) });

export async function listMealTimes(db: Db, hospitalId: string): Promise<MealTime[]> {
  return db.mealTime.findMany({ where: { hospitalId }, orderBy: [{ position: 'asc' }, { name: 'asc' }], select: { id: true, name: true } });
}

async function splitMealTimes(db: Db, hospitalId: string, id: string) {
  const all = await listMealTimes(db, hospitalId);
  const index = all.findIndex((time) => time.id === id);
  if (index < 0) throw notFound('The meal time');
  return { all, index, others: all.filter((time) => time.id !== id) };
}

export const mealTimeInput = z.strictObject({ name: text });
export const mealTimeChange = z.union([mealTimeInput, z.strictObject({ moveUp: z.literal(true) })]);

export async function addMealTime(db: Db, hospitalId: string, input: z.infer<typeof mealTimeInput>): Promise<MealTime> {
  const others = await listMealTimes(db, hospitalId);
  const last = await db.mealTime.aggregate({ where: { hospitalId }, _max: { position: true } });
  const time = { id: newId('meal'), name: checkMealTime(input.name, others) };
  await db.mealTime.create({ data: { ...time, hospitalId, position: (last._max.position ?? -1) + 1 } });
  return time;
}

export async function changeMealTime(db: Db, hospitalId: string, id: string, change: z.infer<typeof mealTimeChange>): Promise<MealTime[]> {
  const { all, index, others } = await splitMealTimes(db, hospitalId, id);
  if ('name' in change) {
    await db.mealTime.update({ where: { id }, data: { name: checkMealTime(change.name, others) } });
  } else if (index > 0) {
    const order = [...others.slice(0, index - 1), all[index], ...others.slice(index - 1)];
    for (const [position, time] of order.entries()) await db.mealTime.update({ where: { id: time.id }, data: { position } });
  }
  return listMealTimes(db, hospitalId);
}

export async function removeMealTime(db: Db, hospitalId: string, id: string): Promise<void> {
  const { all, index } = await splitMealTimes(db, hospitalId, id);
  if (all.length === 1) throw new AppError('Keep at least one meal time.');
  const dishes = await db.dish.findMany({ where: { hospitalId, mealTimeIds: { has: id } } });
  // Without any meal time a dish would suit all of them, which isn't what was chosen.
  const only = dishes.filter((dish) => dish.mealTimeIds.length === 1).map((dish) => dish.name);
  if (only.length > 0) throw new AppError(`Only for ${all[index].name}: ${only.join(', ')}. Give these dishes another meal time first.`);
  for (const dish of dishes) {
    await db.dish.update({ where: { id: dish.id }, data: { mealTimeIds: dish.mealTimeIds.filter((item) => item !== id) } });
  }
  await db.mealTime.delete({ where: { id } });
}

// ---- Dishes

const toDish = ({ hospitalId: _, createdAt: __, price, gstRate, ...row }: DishRow): Dish => ({
  ...row, price: price.toNumber(), gstRate: gstRate.toNumber(),
});

export async function listDishes(db: Db, hospitalId: string): Promise<Dish[]> {
  return (await db.dish.findMany({ where: { hospitalId }, orderBy: { name: 'asc' } })).map(toDish);
}

export async function getDish(db: Db, hospitalId: string, id: string): Promise<Dish> {
  const row = await db.dish.findFirst({ where: { id, hospitalId } });
  if (!row) throw notFound('The dish');
  return toDish(row);
}

export const dishInput = z.strictObject({
  name: text,
  mealTimeIds: z.array(text).max(50).describe('Empty when it suits any meal time'),
  tags: text.describe('Such as "No salt, soft"'),
  allergens: text.describe('Such as "Milk, nuts"'),
  isCharged: z.boolean().default(false).describe('Charged separately, instead of included in the stay'),
  price: z.number().default(0).describe('Rupees, when charged separately'),
  gstRate: z.number().default(0),
  sacCode: text.default(''),
});
export const dishChange = z.union([dishInput, z.strictObject({ isAvailable: z.boolean() })]);

export async function addDish(db: Db, hospitalId: string, input: z.infer<typeof dishInput>): Promise<Dish> {
  const data = checkDish(input, await listDishes(db, hospitalId), await listMealTimes(db, hospitalId));
  return toDish(await db.dish.create({ data: { ...data, id: newId('dish'), hospitalId } }));
}

export async function changeDish(db: Db, hospitalId: string, id: string, change: z.infer<typeof dishChange>): Promise<Dish> {
  await getDish(db, hospitalId, id);
  const others = (await listDishes(db, hospitalId)).filter((dish) => dish.id !== id);
  const data = 'name' in change ? checkDish(change, others, await listMealTimes(db, hospitalId)) : change;
  return toDish(await db.dish.update({ where: { id }, data }));
}

/** Meals already ordered keep the dish's name. */
export async function removeDish(db: Db, hospitalId: string, id: string): Promise<void> {
  const { count } = await db.dish.deleteMany({ where: { id, hospitalId } });
  if (count === 0) throw notFound('The dish');
}
