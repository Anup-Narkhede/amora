import { addInventoryItem, inventoryInput, listInventory } from '@/features/inventory/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listInventory(db, hospitalId));
export const POST = writeRoute(
  inventoryInput,
  ({ db, hospitalId }, input) => addInventoryItem(db, hospitalId, input),
  (user) => can(user, 'inventory', 'edit')
);
