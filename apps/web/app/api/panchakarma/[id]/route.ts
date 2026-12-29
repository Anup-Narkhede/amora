import { completeDay, protocolChange } from '@/features/panchakarma/server';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(protocolChange, ({ db, hospitalId, params }) =>
  completeDay(db, hospitalId, params.id)
);
