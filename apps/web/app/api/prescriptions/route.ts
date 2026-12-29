import { addPrescription, prescriptionInput, listPrescriptions } from '@/features/prescriptions/server';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listPrescriptions(db, hospitalId));
export const POST = writeRoute(
  prescriptionInput,
  ({ db, hospitalId }, input) => addPrescription(db, hospitalId, input)
);
