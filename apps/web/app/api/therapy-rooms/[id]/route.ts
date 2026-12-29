import { can } from '@/features/session/logic';
import { editTherapyRoom, removeTherapyRoom, therapyRoomInput } from '@/features/therapy-rooms/server';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  therapyRoomInput,
  ({ db, hospitalId, params }, input) => editTherapyRoom(db, hospitalId, params.id, input),
  (user) => can(user, 'rooms', 'edit')
);
export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, params }) => removeTherapyRoom(db, hospitalId, params.id),
  (user) => can(user, 'rooms', 'edit')
);
