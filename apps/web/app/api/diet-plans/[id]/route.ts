import { changeDietPlan, dietPlanInput, removeDietPlan } from '@/features/diet-plans/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(dietPlanInput, ({ db, hospitalId, params }, input) => changeDietPlan(db, hospitalId, params.id, input), isPhysicianOrAdmin);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removeDietPlan(db, hospitalId, params.id), isPhysicianOrAdmin);
