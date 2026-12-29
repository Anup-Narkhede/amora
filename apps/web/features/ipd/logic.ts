import { formatDate, formatTime } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { parsePrice } from '@/lib/money';
import type { Diet, SoapNote, Therapy, Vitals } from './types';

export const DIET_STATUSES = ['Ordered for Kitchen', 'In Preparation', 'Delivered'] as const;

/** Records saved before entries had IDs get one from their age: new entries go first, so it stays the same. */
const ageId = (prefix: string, index: number, total: number) => `${prefix}-old-${total - index}`;

export const normalizeEntry =
  (prefix: string) =>
  <T extends { id: string }>(raw: any, index: number, total: number): T => ({
    ...raw,
    id: raw?.id || ageId(prefix, index, total),
  });

export function normalizeDiet(raw: any, index = 0, total = 1): Diet {
  return {
    ...raw,
    id: raw?.id || ageId('diet', index, total),
    date: raw?.date ?? '',
    meal: raw?.meal ?? raw?.mealType ?? '',
    directives: raw?.directives ?? raw?.dietInstruction ?? '',
    status: DIET_STATUSES.includes(raw?.status) ? raw.status : DIET_STATUSES[0],
  };
}

export function createVitals(
  input: Pick<Vitals, 'bp' | 'temp' | 'pulse' | 'spo2' | 'nurse'>,
  now: Date = new Date()
): Vitals {
  return {
    id: newId('vitals'),
    date: `${formatDate(now)} ${formatTime(now)}`,
    bp: input.bp.trim() || '120/80',
    temp: `${input.temp.trim() || '98.6'} °F`,
    pulse: `${input.pulse.trim() || '72'} bpm`,
    spo2: `${input.spo2.trim() || '98'}%`,
    nurse: input.nurse,
  };
}

export function createDiet(meal: string, directives: string, now: Date = new Date()): Diet {
  if (!directives.trim()) throw new AppError('Please enter the kitchen directives for this meal.');
  return { id: newId('diet'), date: formatDate(now), meal, directives: directives.trim(), status: DIET_STATUSES[0] };
}

/** "Shirodhara — ₹1500 (45 Mins)" → { name: "Shirodhara", price: 1500 } */
export function parseProcedure(label: string): { name: string; price: number } {
  const [name, details = ''] = label.split('—');
  return { name: name.trim(), price: parsePrice(details.split('₹')[1]) };
}

export function createTherapy(procedureLabel: string, therapist: string, now: Date = new Date()): Therapy {
  const { name, price } = parseProcedure(procedureLabel);
  if (!name) throw new AppError('Please select a procedure.');
  return {
    id: newId('therapy'),
    date: formatDate(now),
    procedure: name,
    therapist,
    price: String(price),
    status: 'Completed / Rendered',
  };
}

export function createSoapNote(note: string, physician: string, now: Date = new Date()): SoapNote {
  if (!note.trim()) throw new AppError('Please enter the round note.');
  return { id: newId('soap'), date: `${formatDate(now)} at ${formatTime(now)}`, note: note.trim(), physician };
}
