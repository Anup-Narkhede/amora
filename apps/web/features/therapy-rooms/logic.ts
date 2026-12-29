import { AppError } from '@/lib/errors';

/** Where therapy is given. Separate from the rooms patients stay in, so it never affects beds. */
export interface TherapyRoom {
  id: string;
  name: string;
  /** Patients who can be treated at once. */
  capacity: number;
}

export function checkTherapyRoom(input: Omit<TherapyRoom, 'id'>, others: Pick<TherapyRoom, 'name'>[]): Omit<TherapyRoom, 'id'> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new AppError('Give the therapy room a name.');
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 50) {
    throw new AppError('Patients at once must be a whole number from 1 to 50.');
  }
  if (others.some((room) => room.name.toLowerCase() === name.toLowerCase())) throw new AppError(`"${name}" already exists.`);
  return { name, capacity: input.capacity };
}
