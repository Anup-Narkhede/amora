import type { Hospital } from '@prisma/client';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { addDefaultMealTimes } from '../menus/server';
import { cleanSettings, type Facility, type HospitalSettings } from '../settings/logic';
import { setupAdmin } from '../staff/logic';
import { insertStaff, requireGoodPin } from '../staff/server';
import type { HospitalProfile } from './types';

const profile = { id: true, name: true, city: true } as const;

/** Only while developing. Online, hospitals are found by their code. */
export async function listHospitals(db: Db): Promise<HospitalProfile[]> {
  return db.hospital.findMany({ select: profile, orderBy: { createdAt: 'asc' } });
}

export async function findHospital(db: Db, code: string): Promise<HospitalProfile[]> {
  return db.hospital.findMany({ where: { code: code.trim().toUpperCase() }, select: profile });
}

/** 8 characters, without ones that look alike. About a million million combinations. */
export function newHospitalCode(): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
}

export const hospitalInput = z.object({ name: text, city: text, phone: text, address: text, pin: text.describe("The administrator's first PIN") });

/** A new hospital starts empty, with one administrator who can add the rest. */
export async function addHospital(db: Db, input: z.infer<typeof hospitalInput>): Promise<HospitalProfile> {
  const name = input.name.trim();
  if (!name) throw new AppError('Hospital / Clinic Name is required.');
  const pin = requireGoodPin(input.pin);
  const { id, city } = await db.hospital.create({
    data: {
      id: newId('hosp'),
      code: newHospitalCode(),
      name,
      city: input.city.trim() || 'Pune',
      phone: input.phone.trim(),
      address: input.address.trim(),
    },
  });
  await addDefaultMealTimes(db, id);
  await insertStaff(db, id, setupAdmin(name), { pin, mustChangePin: true });
  return { id, name, city };
}

const toFacility = (row: Hospital): Facility => ({
  hospitalName: row.name,
  code: row.code,
  city: row.city,
  tagline: row.tagline,
  address: row.address,
  phone: row.phone,
  email: row.email,
  registrationNo: row.registrationNo,
  gstin: row.gstin,
  primaryPhysician: row.primaryPhysician,
  logoBase64: row.logoBase64 ?? undefined,
});

export async function getFacility(db: Db, hospitalId: string): Promise<Facility> {
  return toFacility(await db.hospital.findUniqueOrThrow({ where: { id: hospitalId } }));
}

export const settingsInput = z.object({
  hospitalName: text,
  tagline: text,
  address: text,
  phone: text,
  email: text,
  registrationNo: text,
  gstin: text,
  primaryPhysician: text,
});

export async function saveSettings(db: Db, hospitalId: string, input: HospitalSettings): Promise<Facility> {
  const { hospitalName, ...settings } = cleanSettings(input);
  return toFacility(await db.hospital.update({ where: { id: hospitalId }, data: { name: hospitalName, ...settings } }));
}
