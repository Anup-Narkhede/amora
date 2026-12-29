import { getCareRecord } from '@/features/ipd/server';
import { getPatient } from '@/features/patients/server';
import { can } from '@/features/session/logic';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  async ({ db, hospitalId, params }) => getCareRecord(db, (await getPatient(db, hospitalId, params.id)).id),
  (user) => can(user, 'ipd', 'view')
);
