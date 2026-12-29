import { addDiet, dietInput } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  dietInput,
  async ({ db, hospitalId, params }, input) => {
    const patient = await getPatient(db, hospitalId, params.id);
    return addDiet(db, { hospitalId, patientId: patient.id }, input);
  },
  (user) => can(user, 'ipd', 'edit')
);
