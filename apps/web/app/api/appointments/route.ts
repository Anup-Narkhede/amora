import { addAppointment, appointmentInput, listAppointments } from '@/features/appointments/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(({ db, hospitalId }) => listAppointments(db, hospitalId));
export const POST = writeRoute(
  appointmentInput,
  ({ db, hospitalId }, input) => addAppointment(db, hospitalId, input),
  (user) => can(user, 'opd', 'edit')
);
