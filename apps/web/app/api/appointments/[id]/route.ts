import { appointmentChange, changeAppointment } from '@/features/appointments/server';
import { can } from '@/features/session/logic';
import { writeRoute } from '@/lib/server/route';

export const PATCH = writeRoute(appointmentChange, ({ db, hospitalId, params, user }, change) =>
  changeAppointment(db, hospitalId, params.id, change, user.staffName),
  (user) => can(user, 'opd', 'edit')
);
