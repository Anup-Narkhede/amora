import { addInsurer, insurerInput, listInsurers } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listInsurers(db, hospitalId));
export const POST = writeRoute(
  insurerInput,
  ({ db, hospitalId }, input) => addInsurer(db, hospitalId, input),
  (user) => can(user, 'billing', 'edit') || can(user, 'opd', 'edit')
);
