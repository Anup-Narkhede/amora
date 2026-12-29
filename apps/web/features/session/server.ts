import type { NextRequest } from 'next/server';
import type { z } from 'zod';
import { AppError } from '@/lib/errors';
import { audit } from '@/lib/server/audit';
import { prisma } from '@/lib/server/db';
import { hashPin, verifyPin } from '@/lib/server/pin';
import { throttle } from '@/lib/server/throttle';
import { pinProblem } from '../staff/logic';
import { requireGoodPin } from '../staff/server';
import type { pinChangeInput, signInInput } from './input';
import type { SessionUser } from './types';

const MAX_WRONG_PINS = 5;
const LOCK_MINUTES = 15;

type SignedIn = { id: string; sessionVersion: number };

/** Checks the PIN. After 5 wrong ones in a row, that person can't sign in for 15 minutes. */
export async function signIn(request: NextRequest, input: z.infer<typeof signInInput>): Promise<SignedIn> {
  const forgive = await throttle(request, 'sign-in', 30);
  const { hospitalId, staffId, pin } = input;
  const wrong = new AppError('Wrong PIN for this person.', 401);

  // Locking the row makes many guesses sent at once count one by one.
  const outcome = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "Staff" WHERE id = ${staffId} FOR UPDATE`;
    const staff = await db.staff.findFirst({ where: { id: staffId, hospitalId } });
    if (!staff) return wrong;
    const user = { id: staff.id, staffName: staff.staffName };
    const isLocked = staff.lockedUntil !== null && staff.lockedUntil > new Date();
    if (isLocked) return new AppError(`Too many wrong PINs. Try again in ${LOCK_MINUTES} minutes, or ask an administrator for a new PIN.`, 429);

    if (!(await verifyPin(pin, staff.pinHash))) {
      const failures = staff.failedSignIns + 1;
      const locks = failures >= MAX_WRONG_PINS;
      await db.staff.update({
        where: { id: staff.id },
        data: {
          failedSignIns: locks ? 0 : failures,
          lockedUntil: locks ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
      await audit(db, request, { hospitalId, kind: 'SIGN_IN_FAILED', summary: locks ? 'Wrong PIN. Sign-in locked for 15 minutes' : 'Wrong PIN', user });
      return wrong;
    }
    // The demo staff all have a well-known PIN. It must never open a live system.
    if (process.env.NODE_ENV === 'production' && pinProblem(pin)) {
      await audit(db, request, { hospitalId, kind: 'DENIED', summary: 'Sign-in refused: the PIN is too easy for a live system', user });
      return new AppError('This PIN is too easy to guess for a live system. Ask an administrator to set a new one.', 403);
    }
    await db.staff.update({ where: { id: staff.id }, data: { failedSignIns: 0, lockedUntil: null } });
    await audit(db, request, { hospitalId, kind: 'SIGN_IN', summary: 'Signed in', user });
    return { id: staff.id, sessionVersion: staff.sessionVersion };
  });
  if (outcome instanceof AppError) throw outcome;
  await forgive();
  return outcome;
}

/** Changes someone's own PIN, and signs them out on every other device. */
export async function changeOwnPin(
  request: NextRequest,
  hospitalId: string,
  user: SessionUser,
  { current, next }: z.infer<typeof pinChangeInput>
): Promise<SignedIn> {
  const forgive = await throttle(request, 'pin-change', 20);
  const staff = await prisma.staff.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPin(current, staff.pinHash))) throw new AppError('Your current PIN is wrong.');
  await forgive();
  const pin = requireGoodPin(next);
  if (await verifyPin(pin, staff.pinHash)) throw new AppError('Choose a PIN you have not been using.');
  return prisma.$transaction(async (db) => {
    const updated = await db.staff.update({
      where: { id: user.id },
      data: { pinHash: await hashPin(pin), mustChangePin: false, sessionVersion: { increment: 1 } },
      select: { id: true, sessionVersion: true },
    });
    await audit(db, request, { hospitalId, kind: 'CHANGE', summary: 'Changed their own PIN', user });
    return updated;
  });
}
