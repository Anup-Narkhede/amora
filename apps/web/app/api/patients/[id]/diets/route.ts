import { listPatientDiets, prescribeDiet, prescribeInput } from '@/features/diet-plans/server';
import { getPatient } from '@/features/patients/server';
import { can, displayName, isPhysicianOrAdmin } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  async ({ db, hospitalId, params }) => listPatientDiets(db, (await getPatient(db, hospitalId, params.id)).id),
  (user) => can(user, 'opd', 'view') || can(user, 'ipd', 'view')
);
export const POST = writeRoute(
  prescribeInput,
  ({ db, hospitalId, params, user }, input) => prescribeDiet(db, hospitalId, params.id, input, displayName(user, 'Attending Physician')),
  isPhysicianOrAdmin
);
