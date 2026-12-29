import type { NextRequest } from 'next/server';
import { AppError } from '@/lib/errors';
import { prisma } from './db';

const WINDOW_MINUTES = 15;

/**
 * The caller's address, or '' when it isn't known. Only the last address in `x-forwarded-for` counts:
 * the nearest server adds it, while the caller can make up the others.
 */
export function clientIp(request: NextRequest): string {
  return (request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '').slice(0, 64);
}

/**
 * Refuses more than `limit` failed attempts from one address in 15 minutes. Call the returned function
 * when an attempt succeeds, so it doesn't count: everyone in a hospital usually shares one address.
 */
export async function throttle(request: NextRequest, action: string, limit: number): Promise<() => Promise<void>> {
  const ip = clientIp(request);
  if (!ip) return async () => {};
  const key = `${action}:${ip}`;
  const resetAt = new Date(Date.now() + WINDOW_MINUTES * 60_000);
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "Throttle" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "Throttle"."resetAt" < now() THEN 1 ELSE "Throttle"."count" + 1 END,
      "resetAt" = CASE WHEN "Throttle"."resetAt" < now() THEN ${resetAt} ELSE "Throttle"."resetAt" END
    RETURNING "count"`;
  if (count > limit) throw new AppError(`Too many attempts. Wait ${WINDOW_MINUTES} minutes and try again.`, 429);
  return async () => {
    await prisma.throttle.updateMany({ where: { key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
  };
}
