import { addDietPlan, dietPlanInput, listDietPlans } from '@/features/diet-plans/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listDietPlans(db, hospitalId));
export const POST = writeRoute(dietPlanInput, ({ db, hospitalId }, input) => addDietPlan(db, hospitalId, input), isPhysicianOrAdmin);
