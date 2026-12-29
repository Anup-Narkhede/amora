import { addFollowUp, followUpInput } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  followUpInput,
  ({ db, hospitalId, user, params }, input) => addFollowUp(db, { hospitalId, staffName: user.staffName }, params.id, input),
  (user) => can(user, 'billing', 'view')
);
