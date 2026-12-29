import { formatDate, formatTime, isSameDay } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { dishDetails, suits, type Dish, type MealTime } from '../menus/logic';
import type { Readings, SoapNote, Therapy, Vitals } from './types';

/** The kitchen moves a meal through these. */
export const DIET_STATUSES = ['Ordered for Kitchen', 'In Preparation', 'Delivered'] as const;
/** Set when the patient goes home, or a doctor stops the diet plan, before the meal is delivered. It isn't cooked, and isn't deleted either. */
export const MEAL_STOPPED = 'Stopped';

export const NOT_MEASURED = 'Not measured';

/** Adds the unit. A blank stays blank: a guessed reading could be mistaken for a real one. */
export function measured(value: string, unit: string): string {
  const text = value.trim();
  if (!text) return NOT_MEASURED;
  return text.endsWith(unit.trim()) ? text : `${text}${unit}`;
}

export const BLANK_READINGS: Readings = { bp: '', temp: '', pulse: '', spo2: '', weight: '', respRate: '' };

export const hasReadings = (readings: Readings) => Object.values(readings).some((value) => value.trim());

/**
 * What was measured today, for filling in a consultation: the newest value of each reading, without its
 * unit. What wasn't measured stays blank, and older readings are never used.
 */
export function todaysReadings(entries: Vitals[], today: string): Readings {
  const fromToday = entries.filter((entry) => isSameDay(entry.date, today));
  const latest = (name: keyof Readings) =>
    fromToday.map((entry) => entry[name]).find((value) => value && value !== NOT_MEASURED)?.replace(/\s*(mmHg|°F|bpm|%|kg|\/min)$/, '') ?? '';
  return { bp: latest('bp'), temp: latest('temp'), pulse: latest('pulse'), spo2: latest('spo2'), weight: latest('weight'), respRate: latest('respRate') };
}

export function createVitals(
  input: Readings & Pick<Vitals, 'nurse'>,
  now: Date = new Date()
): Vitals {
  const { nurse, ...readings } = input;
  if (!hasReadings(readings)) {
    throw new AppError('Enter at least one reading.');
  }
  return {
    id: newId('vitals'),
    date: `${formatDate(now)} ${formatTime(now)}`,
    bp: measured(input.bp, ' mmHg'),
    temp: measured(input.temp, ' °F'),
    pulse: measured(input.pulse, ' bpm'),
    spo2: measured(input.spo2, '%'),
    weight: measured(input.weight, ' kg'),
    respRate: measured(input.respRate, ' /min'),
    nurse,
  };
}

/** A meal for one patient on one day, from the menu or typed. */
export function createDiet(
  order: { mealTime: MealTime; dish?: Dish; directives: string; price?: number; note: string; date: string },
  today: string
) {
  const { mealTime, dish, date } = order;
  if (date < today) throw new AppError("Meals can't be ordered for a day in the past.");
  if (dish && !dish.isAvailable) throw new AppError(`${dish.name} is switched off in Menus.`);
  if (dish && !suits(dish, mealTime.id)) throw new AppError(`${dish.name} isn't served at ${mealTime.name}.`);
  const directives = dish?.name ?? order.directives.trim();
  if (!directives) throw new AppError('Choose a dish, or type what to prepare.');
  const price = dish?.price ?? order.price ?? 0;
  if (!Number.isFinite(price) || price < 0) throw new AppError('The price must be zero or more.');
  return {
    id: newId('diet'),
    meal: mealTime.name,
    mealTimeId: mealTime.id,
    dishId: dish?.id ?? null,
    directives,
    details: dish ? dishDetails(dish) : '',
    note: order.note.trim(),
    price,
    gstRate: dish?.gstRate ?? 0,
    sacCode: dish?.sacCode ?? '',
    status: DIET_STATUSES[0] as string,
    servedOn: date,
  };
}

/** A therapy as given, with its price at that time. Later changes to the price list don't alter it. */
export function createTherapy(
  given: { name: string; price: number; gstRate: number; sacCode: string },
  therapist: string,
  now: Date = new Date()
): Therapy {
  const procedure = given.name.trim();
  if (!procedure) throw new AppError('Say which therapy was given.');
  if (!Number.isFinite(given.price) || given.price < 0) throw new AppError('The price must be zero or more.');
  return {
    id: newId('therapy'),
    date: formatDate(now),
    procedure,
    therapist,
    price: String(given.price),
    gstRate: given.gstRate,
    sacCode: given.sacCode,
    status: 'Completed / Rendered',
    isBilled: false,
  };
}

export function createSoapNote(note: string, physician: string, now: Date = new Date()): SoapNote {
  if (!note.trim()) throw new AppError('Please enter the round note.');
  return { id: newId('soap'), date: `${formatDate(now)} at ${formatTime(now)}`, note: note.trim(), physician };
}
