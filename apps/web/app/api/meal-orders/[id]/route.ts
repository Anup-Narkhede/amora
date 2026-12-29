import { mealStatusInput, setMealStatus } from '@/features/ipd/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  mealStatusInput,
  ({ db, hospitalId, params }, { status }) => setMealStatus(db, hospitalId, params.id, status),
  (user) => can(user, 'kitchen', 'edit')
);
