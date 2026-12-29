import { addSoapNote, soapInput } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { displayName, isPhysicianOrAdmin } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const POST = writeRoute(
  soapInput,
  async ({ db, hospitalId, params, user }, input) => {
    const patient = await getPatient(db, hospitalId, params.id);
    return addSoapNote(db, { hospitalId, patientId: patient.id }, input, displayName(user, 'Attending Physician'));
  },
  isPhysicianOrAdmin
);
