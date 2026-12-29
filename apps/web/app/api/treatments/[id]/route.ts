import { can } from '@/features/session/logic';
import { removeTreatment, tagTreatment, treatmentChange } from '@/features/treatments/server';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(
  treatmentChange,
  ({ db, hospitalId, params }, change) => tagTreatment(db, hospitalId, params.id, change),
  (user) => can(user, 'treatments', 'edit')
);
export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, params }) => removeTreatment(db, hospitalId, params.id),
  (user) => can(user, 'treatments', 'edit')
);
