import { getPatient } from '@/features/patients/server';
import { readRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId, params }) => getPatient(db, hospitalId, params.id));
