import { addPatient, listPatients, patientInput } from '@/features/patients/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listPatients(db, hospitalId));
export const POST = writeRoute(
  patientInput,
  ({ db, hospitalId }, input) => addPatient(db, hospitalId, input),
  (user) => can(user, 'opd', 'edit')
);
