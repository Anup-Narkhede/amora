import { changeDish, dishChange, removeDish } from '@/features/menus/server';
import { can } from '@/features/session/logic';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  dishChange,
  ({ db, hospitalId, params }, change) => changeDish(db, hospitalId, params.id, change),
  (user) => can(user, 'kitchen', 'edit')
);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removeDish(db, hospitalId, params.id), (user) => can(user, 'kitchen', 'edit'));
