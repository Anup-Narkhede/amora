import { insurerInput, updateInsurer } from '@/features/claims/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  insurerInput,
  ({ db, hospitalId, params }, input) => updateInsurer(db, hospitalId, params.id, input),
  (user) => can(user, 'billing', 'edit')
);
