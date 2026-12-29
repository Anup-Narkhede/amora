import { formatDate, formatTime } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Diet, SoapNote, Therapy, Vitals } from './types';

export const DIET_STATUSES = ['Ordered for Kitchen', 'In Preparation', 'Delivered'] as const;

export const NOT_MEASURED = 'Not measured';

/** Adds the unit. A blank stays blank: a guessed reading could be mistaken for a real one. */
export function measured(value: string, unit: string): string {
  const text = value.trim();
  if (!text) return NOT_MEASURED;
  return text.endsWith(unit.trim()) ? text : `${text}${unit}`;
}

export function createVitals(
  input: Pick<Vitals, 'bp' | 'temp' | 'pulse' | 'spo2' | 'nurse'>,
  now: Date = new Date()
): Vitals {
  if (![input.bp, input.temp, input.pulse, input.spo2].some((value) => value.trim())) {
    throw new AppError('Enter at least one reading.');
  }
  return {
    id: newId('vitals'),
    date: `${formatDate(now)} ${formatTime(now)}`,
    bp: measured(input.bp, ' mmHg'),
    temp: measured(input.temp, ' °F'),
    pulse: measured(input.pulse, ' bpm'),
    spo2: measured(input.spo2, '%'),
    nurse: input.nurse,
  };
}

export function createDiet(meal: string, directives: string, now: Date = new Date()): Diet {
  if (!directives.trim()) throw new AppError('Please enter the kitchen directives for this meal.');
  return { id: newId('diet'), date: formatDate(now), meal, directives: directives.trim(), status: DIET_STATUSES[0] };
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
