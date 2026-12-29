import { PrismaClient, type Prisma } from '@prisma/client';

// `next dev` reloads modules on every change; keep one client so connections don't pile up.
const globals = globalThis as { prisma?: PrismaClient };
export const prisma = globals.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') globals.prisma = prisma;

export type Db = Prisma.TransactionClient;

/** Newest first, as every list is shown. */
export const newestFirst = { orderBy: { createdAt: 'desc' } } as const;

export const toDbDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
export const fromDbDate = (date: Date) => date.toISOString().slice(0, 10);
