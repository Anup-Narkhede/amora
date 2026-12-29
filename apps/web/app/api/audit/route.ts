import { auditQuery, listAudit } from '@/features/audit/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  ({ db, hospitalId, query }) => listAudit(db, hospitalId, auditQuery.parse(Object.fromEntries(query))),
  isPhysicianOrAdmin
);
