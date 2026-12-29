import { addVitals, vitalsInput } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { can, displayName } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  vitalsInput,
  async ({ db, hospitalId, params, user }, input) => {
    const patient = await getPatient(db, hospitalId, params.id);
    return addVitals(db, { hospitalId, patientId: patient.id }, input, displayName(user, 'Staff'));
  },
  (user) => can(user, 'ipd', 'edit')
);
