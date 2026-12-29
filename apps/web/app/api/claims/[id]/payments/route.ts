import { addPayment, paymentInput } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  paymentInput,
  ({ db, hospitalId, user, params }, input) => addPayment(db, { hospitalId, staffName: user.staffName }, params.id, input),
  (user) => can(user, 'billing', 'view')
);
