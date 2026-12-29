import type { Prisma, Staff as StaffRow } from '@prisma/client';
import { z } from 'zod';
import { AppError, notFound } from '@/lib/errors';
import { newestFirst, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { hashPin } from '@/lib/server/pin';
import { isPhysicianOrAdmin } from '../session/logic';
import type { Permissions } from '../session/types';
import { createStaff, DEFAULT_PERMISSIONS, DEFAULT_PIN, formatStaffLabel, isValidPinFormat } from './logic';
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
});

export async function listStaff(db: Db, hospitalId: string): Promise<Staff[]> {
  return (await db.staff.findMany({ where: { hospitalId }, ...newestFirst })).map(toStaff);
}

export async function listStaffLogins(db: Db, hospitalId: string): Promise<StaffLogin[]> {
  const rows = await db.staff.findMany({ where: { hospitalId }, orderBy: { createdAt: 'asc' } });
  return rows.map((row) => ({ id: row.id, label: formatStaffLabel(toStaff(row)), isSetupAdmin: row.isSetupAdmin }));
}

export async function insertStaff(db: Db, hospitalId: string, staff: Staff, pin = DEFAULT_PIN): Promise<Staff> {
  const { permissions, ...fields } = staff;
  return toStaff(
    await db.staff.create({
      data: {
        ...fields,
        hospitalId,
        permissions: permissions as Prisma.InputJsonObject,
        pinHash: await hashPin(pin),
      },
    })
  );
}

export const staffInput = z.object({
  staffName: text,
  roleType: text,
  credentials: text,
  department: text,
  phone: text,
});

export const addStaff = (db: Db, hospitalId: string, input: z.infer<typeof staffInput>) =>
  insertStaff(db, hospitalId, createStaff(input));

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
  if (!isValidPinFormat(change.pin)) throw new AppError('Login PIN must be 4 to 6 digits.');
  return toStaff(await db.staff.update({ where: { id }, data: { pinHash: await hashPin(change.pin) } }));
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
