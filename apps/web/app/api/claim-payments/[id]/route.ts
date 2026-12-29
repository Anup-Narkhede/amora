import { removePayment } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, user, params }) => removePayment(db, { hospitalId, staffName: user.staffName }, params.id),
  (user) => can(user, 'billing', 'edit')
);
