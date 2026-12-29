import { addTherapy, therapyInput } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  therapyInput,
  async ({ db, hospitalId, params }, input) => {
    const patient = await getPatient(db, hospitalId, params.id);
    return addTherapy(db, { hospitalId, patientId: patient.id }, input);
  },
  (user) => can(user, 'ipd', 'edit')
);
