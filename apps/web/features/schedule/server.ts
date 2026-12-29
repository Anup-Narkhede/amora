import type { Db } from '@/lib/server/db';
import { listTherapies } from '../ipd/server';
import { listProtocols } from '../panchakarma/server';
import { isHospitalized } from '../patients/logic';
import { listPatients } from '../patients/server';
import { buildSchedule, type ScheduledTherapy } from './logic';

export async function getTherapistSchedule(db: Db, hospitalId: string, today: string): Promise<ScheduledTherapy[]> {
  const [patients, protocols] = await Promise.all([listPatients(db, hospitalId), listProtocols(db, hospitalId)]);
  const schedules = await Promise.all(
    patients.map(async (patient) =>
      buildSchedule(
        patient,
        protocols,
        isHospitalized(patient.careStatus) ? await listTherapies(db, patient.id) : [],
        today
      )
    )
  );
  return schedules.flat();
}
