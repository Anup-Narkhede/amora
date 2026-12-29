import { claimChange, getClaim, updateClaim } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId, params }) => getClaim(db, hospitalId, params.id), (user) => can(user, 'billing', 'view'));
export const PATCH = writeRoute(
  claimChange,
  ({ db, hospitalId, user, params }, change) => updateClaim(db, { hospitalId, staffName: user.staffName }, params.id, change),
  (user) => can(user, 'billing', 'edit')
);
