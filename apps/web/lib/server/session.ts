import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { verifyLicense } from '@/features/license/logic';
import type { Permissions, Session } from '@/features/session/types';
import { prisma } from './db';

const COOKIE = 'hms_session';
const MAX_AGE_SECONDS = 12 * 60 * 60;

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set. Run `npm run db:start` to create apps/web/.env.');
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** The signed-in staff member. Read from the database each time, so permission changes apply at once. */
export async function readSession(request: NextRequest): Promise<Session | null> {
  const [payload, signature = ''] = request.cookies.get(COOKIE)?.value.split('.') ?? [];
  if (!payload) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const { staffId, expiresAt } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (expiresAt < Date.now()) return null;
  const staff = await prisma.staff.findUnique({
    where: { id: staffId },
    include: { hospital: { select: { licenseKey: true } } },
  });
  if (!staff) return null;
  return {
    hospitalId: staff.hospitalId,
    license: verifyLicense(staff.hospital.licenseKey),
    user: {
      id: staff.id,
      staffName: staff.staffName,
      roleType: staff.roleType,
      credentials: staff.credentials,
      permissions: staff.permissions as Permissions,
    },
  };
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
} as const;

export function startSession(response: NextResponse, staffId: string): void {
  const payload = Buffer.from(
    JSON.stringify({ staffId, expiresAt: Date.now() + MAX_AGE_SECONDS * 1000 })
  ).toString('base64url');
  response.cookies.set(COOKIE, `${payload}.${sign(payload)}`, { ...cookieOptions, maxAge: MAX_AGE_SECONDS });
}

export function endSession(response: NextResponse): void {
  response.cookies.set(COOKIE, '', { ...cookieOptions, maxAge: 0 });
}
