import { addTreatment, treatmentInput, listTreatments } from '@/features/treatments/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listTreatments(db, hospitalId));
export const POST = writeRoute(
  treatmentInput,
  ({ db, hospitalId }, input) => addTreatment(db, hospitalId, input),
  (user) => can(user, 'treatments', 'edit')
);
