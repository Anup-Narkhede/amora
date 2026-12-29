import { addRoom, roomInput, listRooms } from '@/features/rooms/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listRooms(db, hospitalId));
export const POST = writeRoute(
  roomInput,
  ({ db, hospitalId }, input) => addRoom(db, hospitalId, input),
  (user) => can(user, 'rooms', 'edit')
);
