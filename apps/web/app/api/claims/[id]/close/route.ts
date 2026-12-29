import { closeClaim, closeInput } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  closeInput,
  ({ db, hospitalId, user, params }, input) => closeClaim(db, { hospitalId, staffName: user.staffName }, params.id, input.reason),
  (user) => can(user, 'billing', 'view')
);
