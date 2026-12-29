import { formatDate, isSameDay } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { admittedStatus, CARE_STATUS, isHospitalized } from '../patients/logic';
import { patientStore } from '../patients/store';
import type { Patient } from '../patients/types';
import { admitPatient, releaseBed } from '../rooms/logic';
import { roomStore } from '../rooms/store';
import type { Room } from '../rooms/types';
import { createTherapy } from './logic';
import { dietStore, pendingChargeStore, therapyStore } from './store';
import type { Diet, Therapy } from './types';

async function requirePatient(patientId: string): Promise<Patient> {
  const patient = await patientStore.get(patientId);
  if (!patient) throw new AppError('Patient record not found in this facility.');
  return patient;
}

/** Fills a bed and marks the patient as admitted. */
export async function admitToRoom(patientId: string, roomId: string): Promise<{ patient: Patient; room: Room }> {
  const patient = await requirePatient(patientId);
  if (isHospitalized(patient.careStatus)) throw new AppError(`${patient.fullName} is already admitted.`);
  const rooms = await roomStore.updateAll((current) => admitPatient(current, roomId, patient));
  const room = rooms.find((item) => item.id === roomId)!;
  const updated = await patientStore.update(patient.id, {
    careStatus: admittedStatus(room),
    admissionDate: formatDate(),
  });
  return { patient: updated, room };
}

/** Frees the bed and moves the patient to billing. */
export async function dischargePatient(patientId: string): Promise<Patient> {
  const patient = await requirePatient(patientId);
  if (!isHospitalized(patient.careStatus)) throw new AppError(`${patient.fullName} is not currently admitted.`);
  await roomStore.updateAll((rooms) => releaseBed(rooms, patient));
  return patientStore.update(patient.id, { careStatus: CARE_STATUS.pendingSettlement });
}

/** Records a therapy and the matching charge for the billing desk. */
export async function scheduleTherapy(patient: Patient, procedure: string, therapist: string): Promise<Therapy> {
  const therapy = await therapyStore(patient).create(createTherapy(procedure, therapist));
  await pendingChargeStore(patient).create({
    id: therapy.id,
    description: `Panchakarma Procedure: ${therapy.procedure} (Therapist: ${therapist})`,
    qty: 1,
    unitPrice: Number(therapy.price),
  });
  return therapy;
}

export interface MealOrder extends Diet {
  patientId: string;
  patientName: string;
  patientUhid: string;
  roomInfo: string;
}

/** Meals for everyone currently admitted, for one day or (with null) all days. */
export async function listMealOrders(isoDate: string | null): Promise<MealOrder[]> {
  const inpatients = (await patientStore.list()).filter((patient) => isHospitalized(patient.careStatus));
  const orders = await Promise.all(
    inpatients.map(async (patient) =>
      (await dietStore(patient).list())
        .filter((diet) => isoDate === null || !diet.date || isSameDay(diet.date, isoDate))
        .map((diet) => ({
          ...diet,
          patientId: patient.id,
          patientName: patient.fullName,
          patientUhid: patient.uhid,
          roomInfo: patient.careStatus,
        }))
    )
  );
  return orders.flat();
}
