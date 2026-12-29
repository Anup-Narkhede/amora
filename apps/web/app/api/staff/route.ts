import { addStaff, staffInput, listStaff } from '@/features/staff/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listStaff(db, hospitalId));
export const POST = writeRoute(
  staffInput,
  ({ db, hospitalId }, input) => addStaff(db, hospitalId, input),
  (user) => can(user, 'staff', 'edit', { requireGrant: true })
);
