import { listMealOrders, mealOrderInput, orderMeals } from '@/features/ipd/server';
import { can } from '@/features/session/logic';
import { isoDate } from '@/lib/server/fields';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

/** ?date=YYYY-MM-DD for one day, or no date for all. */
export const GET = readRoute(
  ({ db, hospitalId, query }) => listMealOrders(db, hospitalId, isoDate.nullable().parse(query.get('date'))),
  (user) => can(user, 'kitchen', 'view')
);
export const POST = writeRoute(
  mealOrderInput,
  ({ db, hospitalId }, input) => orderMeals(db, hospitalId, input),
  (user) => can(user, 'ipd', 'edit')
);
