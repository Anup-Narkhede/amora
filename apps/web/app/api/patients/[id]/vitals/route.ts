import { addVitals, listVitals, vitalsInput } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { can, displayName } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  async ({ db, hospitalId, params }) => listVitals(db, (await getPatient(db, hospitalId, params.id)).id),
  (user) => can(user, 'opd', 'view') || can(user, 'ipd', 'view')
);
export const POST = writeRoute(
  vitalsInput,
  async ({ db, hospitalId, params, user }, input) => {
    const patient = await getPatient(db, hospitalId, params.id);
    return addVitals(db, { hospitalId, patientId: patient.id }, input, displayName(user, 'Staff'));
  },
  (user) => can(user, 'opd', 'edit') || can(user, 'ipd', 'edit')
);
