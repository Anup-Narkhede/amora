import { stopDiet, stopInput } from '@/features/diet-plans/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(stopInput, ({ db, hospitalId, params }) => stopDiet(db, hospitalId, params.id), isPhysicianOrAdmin);
