import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { GST_RATES } from '../billing/logic';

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
  };
}
