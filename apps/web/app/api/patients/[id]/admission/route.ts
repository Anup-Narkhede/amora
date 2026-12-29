import { admissionInput, admitToRoom, dischargePatient } from '@/features/ipd/server';
import { can, displayName } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

const canEditIpd = (user: SessionUser) => can(user, 'ipd', 'edit');

/** Admit */
export const POST = writeRoute(
  admissionInput,
  ({ db, hospitalId, params, user }, input) => admitToRoom(db, hospitalId, params.id, input, displayName(user, 'Staff')),
  canEditIpd
);

/** Discharge */
export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, params }) => dischargePatient(db, hospitalId, params.id),
  canEditIpd
);
