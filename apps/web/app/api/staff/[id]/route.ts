import { can } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { removeStaff, staffChange, updateStaff } from '@/features/staff/server';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

const canEdit = (user: SessionUser) => can(user, 'staff', 'edit', { requireGrant: true });

export const PATCH = writeRoute(
  staffChange,
  ({ db, hospitalId, params }, change) => updateStaff(db, hospitalId, params.id, change),
  canEdit
);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removeStaff(db, hospitalId, params.id), canEdit);
