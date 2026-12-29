import { addDays, daysBetween } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { suits, type Dish, type MealTime } from '../menus/logic';

export const MAX_PLAN_DAYS = 60;

/** One meal of a plan. Names are kept with it, so later changes to the menu don't alter the plan. */
export interface PlanMeal {
  /** 1 for the first day. */
  day: number;
  mealTimeId: string;
  meal: string;
  /** Empty when `directives` was typed. */
  dishId: string;
  directives: string;
}

export type PlanMealInput = Omit<PlanMeal, 'meal'>;

export interface DietPlanInput {
  name: string;
  days: number;
  advice: string;
  meals: PlanMealInput[];
}

export interface DietPlan extends Omit<DietPlanInput, 'meals'> {
  id: string;
  meals: PlanMeal[];
}

export interface PatientDiet extends DietPlan {
  patientId: string;
  doctorName: string;
  startDate: string;
  endDate: string;
  /** Its meals are ordered from the kitchen. */
  isForKitchen: boolean;
  stoppedOn?: string;
}

export interface PrescribeInput extends DietPlanInput {
  startDate: string;
  acceptDuplicates: boolean;
}

/** Checks a plan and fills in the names. Meals come back by day, in the order they're served. */
export function checkPlan(input: DietPlanInput, mealTimes: MealTime[], dishes: Dish[]): Omit<DietPlan, 'id'> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new AppError('Give the diet plan a name.');
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > MAX_PLAN_DAYS) {
    throw new AppError(`A diet plan lasts from 1 to ${MAX_PLAN_DAYS} days.`);
  }
  const taken = new Set<string>();
  const meals = input.meals.map((item): PlanMeal => {
    const time = mealTimes.find((mealTime) => mealTime.id === item.mealTimeId);
    if (!time) throw new AppError('Choose from the listed meal times.');
    if (!Number.isInteger(item.day) || item.day < 1 || item.day > input.days) throw new AppError(`Day ${item.day} is outside the plan.`);
    const slot = `${item.day}/${time.id}`;
    if (taken.has(slot)) throw new AppError(`${time.name} on day ${item.day} is in the plan twice.`);
    taken.add(slot);
    const dish = item.dishId ? dishes.find((option) => option.id === item.dishId) : undefined;
    if (item.dishId && !dish) throw new AppError(`A dish for ${time.name} on day ${item.day} is no longer on the menu.`);
    if (dish && !suits(dish, time.id)) throw new AppError(`${dish.name} isn't served at ${time.name}.`);
    const directives = dish?.name ?? item.directives.trim();
    if (!directives) throw new AppError(`Say what to prepare for ${time.name} on day ${item.day}.`);
    return { day: item.day, mealTimeId: time.id, meal: time.name, dishId: dish?.id ?? '', directives };
  });
  if (meals.length === 0) throw new AppError('Add at least one meal to the plan.');
  const position = (meal: PlanMeal) => mealTimes.findIndex((time) => time.id === meal.mealTimeId);
  meals.sort((a, b) => a.day - b.day || position(a) - position(b));
  return { name, days: input.days, advice: input.advice.trim(), meals };
}

export const endOf = (startDate: string, days: number) => addDays(startDate, days - 1);

/** The plan's last day, or the day before it was stopped. */
export const lastDay = (diet: Pick<PatientDiet, 'endDate' | 'stoppedOn'>) =>
  diet.stoppedOn ? addDays(diet.stoppedOn, -1) : diet.endDate;

/** Two plans may follow each other, but never share a day. */
export function checkNoOverlap(startDate: string, days: number, others: PatientDiet[]): void {
  const end = endOf(startDate, days);
  const clash = others.find((other) => other.startDate <= end && lastDay(other) >= startDate);
  if (clash) throw new AppError(`"${clash.name}" already covers some of these days, until ${clash.endDate}. Stop it first, or start later.`);
}

export type DietState = 'STOPPED' | 'UPCOMING' | 'ONGOING' | 'FINISHED';

export function dietState(diet: PatientDiet, today: string): DietState {
  if (diet.stoppedOn) return 'STOPPED';
  if (today < diet.startDate) return 'UPCOMING';
  return today > diet.endDate ? 'FINISHED' : 'ONGOING';
}

export const isCurrent = (diet: PatientDiet, today: string) => ['UPCOMING', 'ONGOING'].includes(dietState(diet, today));

/** "Day 2 of 3" while it runs */
export const progress = (diet: PatientDiet, today: string) => `Day ${daysBetween(diet.startDate, today) + 1} of ${diet.days}`;

/** The plan as rows of days, from `fromDay` on. Days without meals are left out. */
export function planTable(plan: Pick<DietPlan, 'meals'>, fromDay = 1): { times: string[]; days: { day: number; cells: string[] }[] } {
  const meals = plan.meals.filter((meal) => meal.day >= fromDay);
  const times = [...new Set(plan.meals.map((meal) => meal.meal))];
  const days = [...new Set(meals.map((meal) => meal.day))];
  return {
    times,
    days: days.map((day) => ({
      day,
      cells: times.map((time) => meals.find((meal) => meal.day === day && meal.meal === time)?.directives ?? ''),
    })),
  };
}

/**
 * A plan's meals, ready to edit against today's menu. A dish that has left the menu stays as text. Meals at a
 * meal time that no longer exists are left out and counted.
 */
export function toEditable(meals: PlanMeal[], mealTimes: MealTime[], dishes: Dish[]): { meals: PlanMealInput[]; dropped: number } {
  const kept = meals.filter((meal) => mealTimes.some((time) => time.id === meal.mealTimeId));
  return {
    dropped: meals.length - kept.length,
    meals: kept.map(({ day, mealTimeId, dishId, directives }) => {
      const dish = dishes.find((item) => item.id === dishId);
      const usable = Boolean(dish?.isAvailable && suits(dish, mealTimeId));
      return { day, mealTimeId, dishId: usable ? dishId : '', directives: usable ? '' : directives };
    }),
  };
}
