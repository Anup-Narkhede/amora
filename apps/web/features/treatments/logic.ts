import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';

export interface Treatment {
  id: string;
  treatmentName: string;
  category: string;
  price: string;
  duration: string;
  description?: string;
}

export function createTreatment(input: Omit<Treatment, 'id'>): Treatment {
  const treatmentName = input.treatmentName.trim();
  const price = Number(input.price);
  if (!treatmentName || !input.price.trim() || !Number.isFinite(price) || price < 0) {
    throw new AppError('Please provide a valid treatment name and a non-negative price (₹).');
  }
  return {
    id: newId('treat'),
    treatmentName,
    category: input.category,
    price: String(price),
    duration: input.duration.trim() || '45 Mins',
    description: input.description?.trim() ?? '',
  };
}
