import { addProtocol, protocolInput, listProtocols } from '@/features/panchakarma/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listProtocols(db, hospitalId));
export const POST = writeRoute(
  protocolInput,
  ({ db, hospitalId }, input) => addProtocol(db, hospitalId, input),
  (user) => can(user, 'ipd', 'edit')
);
