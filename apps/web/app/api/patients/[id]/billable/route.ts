import { getBillableCare } from '@/features/billing/server';
import { can } from '@/features/session/logic';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  ({ db, hospitalId, params }) => getBillableCare(db, hospitalId, params.id),
  (user) => can(user, 'billing', 'view')
);
