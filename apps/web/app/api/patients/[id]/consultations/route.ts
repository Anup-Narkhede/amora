import { addConsultation, consultationInput, getPatient, listConsultations } from '@/features/patients/server';
import { can, isPhysicianOrAdmin } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  async ({ db, hospitalId, params }) => listConsultations(db, (await getPatient(db, hospitalId, params.id)).id),
  (user) => can(user, 'opd', 'view')
);
export const POST = writeRoute(
  consultationInput,
  async ({ db, hospitalId, params }, input) =>
    addConsultation(db, hospitalId, (await getPatient(db, hospitalId, params.id)).id, input),
  isPhysicianOrAdmin
);
