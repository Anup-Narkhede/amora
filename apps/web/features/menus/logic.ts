import { AppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import { GST_RATES } from '@/lib/gstRates';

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
  /** Charged separately. Otherwise it's included in the stay, and the price is zero. */
  isCharged: boolean;
  price: number;
  gstRate: number;
  sacCode: string;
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
  if (input.isCharged && !(Number.isFinite(input.price) && input.price > 0)) throw new AppError('Enter the price of a dish that is charged separately.');
  if (input.isCharged && !GST_RATES.includes(input.gstRate)) throw new AppError('Choose one of the listed GST rates.');
  return {
    name: uniqueName(input.name, others, 'dish'),
    mealTimeIds: mealTimes.map((time) => time.id).filter((id) => input.mealTimeIds.includes(id)),
    tags: tidy(input.tags),
    allergens: tidy(input.allergens),
    isCharged: input.isCharged,
    price: input.isCharged ? input.price : 0,
    gstRate: input.isCharged ? input.gstRate : 0,
    sacCode: input.isCharged ? input.sacCode.trim() : '',
  };
}

export const suits = (dish: Pick<Dish, 'mealTimeIds'>, mealTimeId: string) =>
  dish.mealTimeIds.length === 0 || dish.mealTimeIds.includes(mealTimeId);

/** What the kitchen must know about a dish: "No salt, soft. Contains milk" */
export const dishDetails = ({ tags, allergens }: Pick<Dish, 'tags' | 'allergens'>) =>
  [tags, allergens && `Contains ${allergens}`].filter(Boolean).join('. ');

export const INCLUDED = 'Included in stay';

/** "Included in stay", "₹120" or "₹120 + 5% GST" */
export const chargeLabel = ({ price, gstRate }: { price: number; gstRate: number }) =>
  price > 0 ? `${formatRupees(price)}${gstRate > 0 ? ` + ${gstRate}% GST` : ''}` : INCLUDED;
