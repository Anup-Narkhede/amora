import { changeMealTime, mealTimeChange, removeMealTime } from '@/features/menus/server';
import { can } from '@/features/session/logic';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  mealTimeChange,
  ({ db, hospitalId, params }, change) => changeMealTime(db, hospitalId, params.id, change),
  (user) => can(user, 'kitchen', 'edit')
);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removeMealTime(db, hospitalId, params.id), (user) => can(user, 'kitchen', 'edit'));
