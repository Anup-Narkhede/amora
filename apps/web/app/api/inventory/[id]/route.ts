import { changeStock, stockChange } from '@/features/inventory/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  stockChange,
  ({ db, hospitalId, params }, { delta }) => changeStock(db, hospitalId, params.id, delta),
  (user) => can(user, 'inventory', 'edit')
);
