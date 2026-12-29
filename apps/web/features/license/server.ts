import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { daysBetween, todayLocal } from '@/lib/dates';
import type { Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { LICENSE_TIERS, type License } from './logic';

const TRIAL_DAYS = 30;

const contents = z.object({ hospitalId: text, tier: z.enum(LICENSE_TIERS as [string, ...string[]]), expires: z.iso.date() });
export type LicenseContents = z.infer<typeof contents>;

/**
 * Makes a key for one hospital. Only the holder of the private key can do this: the app itself has
 * just the public key, which can check a license but not create one.
 */
export function issueLicense(license: LicenseContents, privateKey: string): string {
  const payload = Buffer.from(JSON.stringify(contents.parse(license)));
  const key = createPrivateKey({ key: Buffer.from(privateKey, 'base64'), format: 'der', type: 'pkcs8' });
  return `${payload.toString('base64url')}.${sign(null, payload, key).toString('base64url')}`;
}

function readLicense(licenseKey: string, publicKey: string): LicenseContents | null {
  try {
    const [payload, signature] = licenseKey.trim().split('.').map((part) => Buffer.from(part, 'base64url'));
    const key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
    return verify(null, payload, key, signature) ? contents.parse(JSON.parse(payload.toString())) : null;
  } catch {
    return null;
  }
}

/** Without LICENSE_PUBLIC_KEY, licenses aren't used. With it, a hospital has a 30-day trial, then needs a key. */
export function verifyLicense(
  hospital: { id: string; licenseKey: string | null; createdAt: Date },
  today = todayLocal(),
  publicKey = process.env.LICENSE_PUBLIC_KEY
): License {
  if (!publicKey) return { isRequired: false, isValid: true, statusMessage: '' };
  const result = (isValid: boolean, statusMessage: string): License => ({ isRequired: true, isValid, statusMessage });
  if (!hospital.licenseKey) {
    const left = TRIAL_DAYS - daysBetween(todayLocal(hospital.createdAt), today);
    return left >= 0 ? result(true, `Trial: ${left} days left.`) : result(false, 'The trial has ended.');
  }
  const license = readLicense(hospital.licenseKey, publicKey);
  if (!license || license.hospitalId !== hospital.id) return result(false, 'The license key is not valid for this hospital.');
  const left = daysBetween(today, license.expires);
  return left >= 0 ? result(true, `Licensed until ${license.expires}.`) : result(false, `The license ended on ${license.expires}.`);
}

export const licenseInput = z.object({ licenseKey: text });

export async function saveLicense(db: Db, hospitalId: string, licenseKey: string): Promise<License> {
  const hospital = await db.hospital.findUniqueOrThrow({ where: { id: hospitalId } });
  const license = verifyLicense({ ...hospital, licenseKey: licenseKey.trim() || 'none' });
  if (!license.isRequired) throw new AppError('Licenses are not used on this installation.');
  if (!license.isValid) throw new AppError(license.statusMessage);
  await db.hospital.update({ where: { id: hospitalId }, data: { licenseKey: licenseKey.trim() } });
  return license;
}
