import { policyInput, removePolicy, savePolicy } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

const canEdit = (user: SessionUser) => can(user, 'opd', 'edit') || can(user, 'billing', 'view');

export const PUT = writeRoute(
  policyInput,
  ({ db, hospitalId, params }, input) => savePolicy(db, hospitalId, params.id, input),
  canEdit
);
export const DELETE = writeRoute(nothing, ({ db, hospitalId, params }) => removePolicy(db, hospitalId, params.id), canEdit);
