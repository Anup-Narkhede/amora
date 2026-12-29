import { z } from 'zod';
import { removeRoom, toggleRoom } from '@/features/rooms/server';
import { can } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

const canEdit = (user: SessionUser) => can(user, 'rooms', 'edit');

export const PATCH = writeRoute(
  z.object({ toggleStatus: z.literal(true) }),
  ({ db, hospitalId, params }) => toggleRoom(db, hospitalId, params.id),
  canEdit
);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removeRoom(db, hospitalId, params.id), canEdit);
