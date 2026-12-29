import { therapyStore } from '../ipd/store';
import { panchakarmaStore } from '../panchakarma/store';
import { isHospitalized } from '../patients/logic';
import { patientStore } from '../patients/store';
import { buildSchedule, type ScheduledTherapy } from './logic';

export async function loadTherapistSchedule(today: string): Promise<ScheduledTherapy[]> {
  const [patients, protocols] = await Promise.all([patientStore.list(), panchakarmaStore.list()]);
  const schedules = await Promise.all(
    patients.map(async (patient) =>
      buildSchedule(
        patient,
        protocols,
        isHospitalized(patient.careStatus) ? await therapyStore(patient).list() : [],
        today
      )
    )
  );
  return schedules.flat();
}
