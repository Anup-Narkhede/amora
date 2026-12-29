import { listDishes, addDish, dishInput } from '@/features/menus/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listDishes(db, hospitalId));
export const POST = writeRoute(dishInput, ({ db, hospitalId }, input) => addDish(db, hospitalId, input), (user) => can(user, 'kitchen', 'edit'));
