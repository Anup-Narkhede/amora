import { can } from '@/features/session/logic';
import { removeTreatment } from '@/features/treatments/server';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, params }) => removeTreatment(db, hospitalId, params.id),
  (user) => can(user, 'treatments', 'edit')
);
