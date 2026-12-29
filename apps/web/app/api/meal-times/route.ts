import { listMealTimes, addMealTime, mealTimeInput } from '@/features/menus/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listMealTimes(db, hospitalId));
export const POST = writeRoute(mealTimeInput, ({ db, hospitalId }, input) => addMealTime(db, hospitalId, input), (user) => can(user, 'kitchen', 'edit'));
