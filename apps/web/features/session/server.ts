import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { prisma } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { verifyPin } from '@/lib/server/pin';

export const signInInput = z.object({ hospitalId: text, staffId: text, pin: text });

/** Checks the PIN and returns the staff ID to start a session for. */
export async function checkSignIn({ hospitalId, staffId, pin }: z.infer<typeof signInInput>): Promise<string> {
  const staff = await prisma.staff.findFirst({ where: { id: staffId, hospitalId } });
  if (!staff || !(await verifyPin(pin, staff.pinHash))) {
    throw new AppError('Invalid security PIN for the selected staff member.', 401);
  }
  return staff.id;
}
