import { completeDay, protocolChange } from '@/features/panchakarma/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(protocolChange, ({ db, hospitalId, params }) =>
  completeDay(db, hospitalId, params.id),
  (user) => can(user, 'ipd', 'edit')
);
