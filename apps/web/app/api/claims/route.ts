import { claimInput, listClaims, requestApproval } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listClaims(db, hospitalId), (user) => can(user, 'billing', 'view'));
export const POST = writeRoute(
  claimInput,
  ({ db, hospitalId, user }, input) => requestApproval(db, { hospitalId, staffName: user.staffName }, input),
  (user) => can(user, 'billing', 'edit')
);
