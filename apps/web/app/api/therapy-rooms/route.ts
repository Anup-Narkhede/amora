import { can } from '@/features/session/logic';
import { addTherapyRoom, listTherapyRooms, therapyRoomInput } from '@/features/therapy-rooms/server';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listTherapyRooms(db, hospitalId));
export const POST = writeRoute(
  therapyRoomInput,
  ({ db, hospitalId }, input) => addTherapyRoom(db, hospitalId, input),
  (user) => can(user, 'rooms', 'edit')
);
