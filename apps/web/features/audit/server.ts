import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { addDays, formatDate, formatTime } from '@/lib/dates';
import type { Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import type { AuditPage } from './types';

const PAGE = 50;

export const auditQuery = z.object({
  kind: z.enum(['VIEW', 'CHANGE', 'SIGN_IN', 'SIGN_IN_FAILED', 'SIGN_OUT', 'DENIED']).optional(),
  staffId: text.optional(),
  patientId: text.optional(),
  date: isoDate.optional(),
  before: z.iso.datetime().optional(),
});

export async function listAudit(db: Db, hospitalId: string, query: z.infer<typeof auditQuery>): Promise<AuditPage> {
  const { kind, staffId, patientId, date, before } = query;
  const startOfDay = (day: string) => new Date(`${day}T00:00:00+05:30`);
  const createdAt: Prisma.DateTimeFilter = {
    ...(date ? { gte: startOfDay(date), lt: startOfDay(addDays(date, 1)) } : {}),
    ...(before && (!date || new Date(before) < startOfDay(addDays(date, 1))) ? { lt: new Date(before) } : {}),
  };
  const rows = await db.auditEntry.findMany({
    where: { hospitalId, kind, staffId, patientId, createdAt },
    orderBy: { createdAt: 'desc' },
    take: PAGE + 1,
  });
  const shown = rows.slice(0, PAGE);
  return {
    entries: shown.map(({ createdAt: at, id, kind: entryKind, summary, staffName, patientId: patient, patientName, details, ip }) => ({
      id, kind: entryKind, summary, staffName, patientId: patient, patientName, details, ip,
      time: `${formatDate(at)}, ${formatTime(at)}`,
    })),
    next: rows.length > PAGE ? shown[PAGE - 1].createdAt.toISOString() : null,
  };
}
