import { listIncome } from '@/features/billing/server';
import { can } from '@/features/session/logic';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

/** Money received, from patients and insurers, on the day it arrived. */
export const GET = readRoute(
  ({ db, hospitalId }) => listIncome(db, hospitalId),
  (user) => can(user, 'reports', 'view')
);
