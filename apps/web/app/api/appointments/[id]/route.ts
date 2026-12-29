import { appointmentChange, setAppointmentStatus } from '@/features/appointments/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(appointmentChange, ({ db, hospitalId, params }, change) =>
  setAppointmentStatus(db, hospitalId, params.id, change),
  (user) => can(user, 'opd', 'edit')
);
