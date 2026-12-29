import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { GST_RATES } from '../billing/logic';

/** Where a treatment can be given. The user sets it; it's never guessed from the name. */
export const GIVEN_IN = ['NOT_SET', 'THERAPY_ROOM', 'PATIENT_ROOM', 'EITHER', 'NO_ROOM'] as const;
export type GivenIn = (typeof GIVEN_IN)[number];
export const GIVEN_IN_LABELS: Record<GivenIn, string> = {
  NOT_SET: 'Not set',
  THERAPY_ROOM: 'Therapy room',
  PATIENT_ROOM: "Patient's own room",
  EITHER: "Therapy or patient's room",
  NO_ROOM: 'No room needed',
};

export interface Treatment {
  id: string;
  treatmentName: string;
  category: string;
  price: string;
  duration: string;
  description?: string;
  /** GST percentage. Zero for exempt healthcare. */
  gstRate: number;
  sacCode: string;
  givenIn: GivenIn;
}

export function createTreatment(input: Omit<Treatment, 'id'>): Treatment {
  const treatmentName = input.treatmentName.trim();
  const price = Number(input.price);
  if (!treatmentName || !input.price.trim() || !Number.isFinite(price) || price < 0) {
    throw new AppError('Please provide a valid treatment name and a non-negative price (₹).');
  }
  if (!GST_RATES.includes(input.gstRate)) throw new AppError('Choose one of the listed GST rates.');
  return {
    id: newId('treat'),
    treatmentName,
    category: input.category,
    price: String(price),
    duration: input.duration.trim() || '45 Mins',
    description: input.description?.trim() ?? '',
    gstRate: input.gstRate,
    sacCode: input.sacCode.trim(),
    givenIn: input.givenIn,
  };
}
