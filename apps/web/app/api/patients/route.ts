import { addVitals, newPatientInput } from '@/features/ipd/server';
import { hasReadings } from '@/features/ipd/logic';
import { addPatient, listPatients } from '@/features/patients/server';
import { can, displayName } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listPatients(db, hospitalId));
export const POST = writeRoute(
  newPatientInput,
  async ({ db, hospitalId, user }, { vitals, ...input }) => {
    const patient = await addPatient(db, hospitalId, input);
    if (vitals && hasReadings(vitals)) await addVitals(db, { hospitalId, patientId: patient.id }, vitals, displayName(user, 'Staff'));
    return patient;
  },
  (user) => can(user, 'opd', 'edit')
);
