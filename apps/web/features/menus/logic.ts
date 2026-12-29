import { AppError } from '@/lib/errors';

/** When meals are served. A new hospital starts with these and can change them. */
export const DEFAULT_MEAL_TIMES = ['Breakfast (Pratashahara)', 'Lunch (Madhyahna Bhojana)', 'Evening Soup (Yusha)', 'Dinner (Ratri Bhojana)'];

export interface MealTime {
  id: string;
  name: string;
}

export interface Dish {
  id: string;
  name: string;
  /** Meal times it suits. Empty for any. */
  mealTimeIds: string[];
  /** Such as "No salt, soft". */
  tags: string;
  /** Such as "Milk, nuts". Shown to staff, not checked against the patient. */
  allergens: string;
  isAvailable: boolean;
}

export type DishInput = Omit<Dish, 'id' | 'isAvailable'>;

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ');

function uniqueName(value: string, others: { name: string }[], what: string): string {
  const name = tidy(value);
  if (!name) throw new AppError(`Give the ${what} a name.`);
  if (others.some((other) => other.name.toLowerCase() === name.toLowerCase())) throw new AppError(`"${name}" already exists.`);
  return name;
}

export const checkMealTime = (name: string, others: MealTime[]) => uniqueName(name, others, 'meal time');

export function checkDish(input: DishInput, others: Pick<Dish, 'name'>[], mealTimes: MealTime[]): DishInput {
  if (input.mealTimeIds.some((id) => !mealTimes.some((time) => time.id === id))) throw new AppError('Choose from the listed meal times.');
  return {
    name: uniqueName(input.name, others, 'dish'),
    mealTimeIds: mealTimes.map((time) => time.id).filter((id) => input.mealTimeIds.includes(id)),
    tags: tidy(input.tags),
    allergens: tidy(input.allergens),
  };
}

export const suits = (dish: Pick<Dish, 'mealTimeIds'>, mealTimeId: string) =>
  dish.mealTimeIds.length === 0 || dish.mealTimeIds.includes(mealTimeId);

/** What the kitchen must know about a dish: "No salt, soft. Contains milk" */
export const dishDetails = ({ tags, allergens }: Pick<Dish, 'tags' | 'allergens'>) =>
  [tags, allergens && `Contains ${allergens}`].filter(Boolean).join('. ');
