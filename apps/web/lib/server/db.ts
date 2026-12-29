import { PrismaClient, type Prisma } from '@prisma/client';

/**
 * On Vercel many copies of the app run at once, and they share the database's few connections. So each
 * copy takes only 2, unless the address says otherwise, and waits its turn for one.
 */
export function databaseUrl(env: Partial<Record<string, string>> = process.env): string | undefined {
  if (!env.VERCEL || !env.DATABASE_URL) return env.DATABASE_URL;
  const url = new URL(env.DATABASE_URL);
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '2');
  if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', '20');
  return url.href;
}

// `next dev` reloads modules on every change; keep one client so connections don't pile up.
const globals = globalThis as { prisma?: PrismaClient };
export const prisma = globals.prisma ??
  // A database far away answers slowly, and a change asks it several things. The default limit is 5 seconds.
  new PrismaClient({ datasourceUrl: databaseUrl(), transactionOptions: { maxWait: 20_000, timeout: 60_000 } });
if (process.env.NODE_ENV !== 'production') globals.prisma = prisma;

export type Db = Prisma.TransactionClient;

/** Newest first, as every list is shown. */
export const newestFirst = { orderBy: { createdAt: 'desc' } } as const;

export const toDbDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
export const fromDbDate = (date: Date) => date.toISOString().slice(0, 10);
