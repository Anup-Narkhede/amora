import type { Prisma, Staff as StaffRow } from '@prisma/client';
import { z } from 'zod';
import { AppError, notFound } from '@/lib/errors';
import { newestFirst, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { hashPin } from '@/lib/server/pin';
import { isPhysicianOrAdmin } from '../session/logic';
import type { Permissions } from '../session/types';
import { createStaff, DEFAULT_PERMISSIONS, pinProblem, signInLabel } from './logic';
import type { Staff, StaffLogin } from './types';

/** The PIN is never sent to the browser. */
const toStaff = (row: StaffRow): Staff => ({
  id: row.id,
  staffName: row.staffName,
  roleType: row.roleType,
  credentials: row.credentials,
  department: row.department,
  phone: row.phone,
  status: row.status,
  permissions: row.permissions as Permissions,
  isSetupAdmin: row.isSetupAdmin,
  isLocked: Boolean(row.lockedUntil && row.lockedUntil > new Date()),
});

export async function listStaff(db: Db, hospitalId: string): Promise<Staff[]> {
  return (await db.staff.findMany({ where: { hospitalId }, ...newestFirst })).map(toStaff);
}

export async function listStaffLogins(db: Db, hospitalId: string): Promise<StaffLogin[]> {
  const rows = await db.staff.findMany({ where: { hospitalId }, orderBy: { createdAt: 'asc' } });
  return rows.map((row) => ({ id: row.id, label: signInLabel(row), isSetupAdmin: row.isSetupAdmin }));
}

/** `mustChangePin` makes the person choose their own at first sign-in. */
export async function insertStaff(
  db: Db,
  hospitalId: string,
  staff: Staff,
  { pin, mustChangePin }: { pin: string; mustChangePin: boolean }
): Promise<Staff> {
  const { permissions, isLocked: _, ...fields } = staff;
  return toStaff(
    await db.staff.create({
      data: {
        ...fields,
        hospitalId,
        permissions: permissions as Prisma.InputJsonObject,
        pinHash: await hashPin(pin),
        mustChangePin,
      },
    })
  );
}

export function requireGoodPin(pin: string): string {
  const problem = pinProblem(pin);
  if (problem) throw new AppError(problem);
  return pin.trim();
}

export const staffInput = z.object({
  staffName: text,
  roleType: text,
  credentials: text,
  department: text,
  phone: text,
  pin: text.describe('Their first PIN. They must change it when they sign in.'),
});

export async function addStaff(db: Db, hospitalId: string, { pin, ...input }: z.infer<typeof staffInput>): Promise<Staff> {
  const staff = createStaff(input);
  return insertStaff(db, hospitalId, staff, { pin: requireGoodPin(pin), mustChangePin: true });
}

const areas = Object.keys(DEFAULT_PERMISSIONS) as (keyof typeof DEFAULT_PERMISSIONS)[];
export const staffChange = z.union([
  z.object({ pin: text }),
  z.object({ permissions: z.record(z.enum(areas), z.object({ view: z.boolean(), edit: z.boolean() })) }),
]);

async function findRow(db: Db, hospitalId: string, id: string): Promise<StaffRow> {
  const row = await db.staff.findFirst({ where: { id, hospitalId } });
  if (!row) throw notFound('The staff member');
  return row;
}

export async function updateStaff(
  db: Db,
  hospitalId: string,
  id: string,
  change: z.infer<typeof staffChange>
): Promise<Staff> {
  await findRow(db, hospitalId, id);
  if ('permissions' in change) {
    return toStaff(await db.staff.update({ where: { id }, data: { permissions: change.permissions } }));
  }
  // Also unlocks them, and signs them out everywhere.
  const pinHash = await hashPin(requireGoodPin(change.pin));
  return toStaff(
    await db.staff.update({
      where: { id },
      data: { pinHash, mustChangePin: true, failedSignIns: 0, lockedUntil: null, sessionVersion: { increment: 1 } },
    })
  );
}

/** Keeps at least one doctor or administrator, so the hospital can't be locked out. */
export async function removeStaff(db: Db, hospitalId: string, id: string): Promise<void> {
  await findRow(db, hospitalId, id);
  const others = await db.staff.findMany({ where: { hospitalId, id: { not: id } } });
  if (!others.some((row) => isPhysicianOrAdmin({ roleType: row.roleType, credentials: row.credentials }))) {
    throw new AppError('This is the last doctor or administrator. Add another before removing this one.');
  }
  await db.staff.delete({ where: { id } });
}
