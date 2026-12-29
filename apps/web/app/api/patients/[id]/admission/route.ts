import { admissionInput, admitToRoom, dischargePatient } from '@/features/ipd/server';
import { can } from '@/features/session/logic';
import type { SessionUser } from '@/features/session/types';
import { nothing } from '@/lib/server/fields';
import { writeRoute } from '@/lib/server/route';

const canEditIpd = (user: SessionUser) => can(user, 'ipd', 'edit');

/** Admit */
export const POST = writeRoute(
  admissionInput,
  ({ db, hospitalId, params }, { roomId }) => admitToRoom(db, hospitalId, params.id, roomId),
  canEditIpd
);

/** Discharge */
export const DELETE = writeRoute(
  nothing,
  ({ db, hospitalId, params }) => dischargePatient(db, hospitalId, params.id),
  canEditIpd
);
