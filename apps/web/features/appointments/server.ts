import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { todayLocal } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import {
  APPOINTMENT_STATUSES, buildAppointment, clashKey, findClashes, findProblems, isPlaceAllowed, newAppointmentId, PLACES,
  type Appointment, type Slot,
} from './logic';

const withDetails = {
  patient: { select: { admissions: { orderBy: { admittedAt: 'desc' }, take: 1 } } },
  treatment: { select: { givenIn: true } },
  therapyRoom: true,
} as const satisfies Prisma.AppointmentInclude;
type Row = Prisma.AppointmentGetPayload<{ include: typeof withDetails }>;

const roomOf = (stay: { roomNumber: string } | undefined) => (stay ? `Room ${stay.roomNumber}` : '');

function toAppointment({ hospitalId: _, createdAt: __, patient, treatment, therapyRoom, ...row }: Row): Appointment {
  const date = fromDbDate(row.date);
  const [stay] = patient?.admissions ?? [];
  const isAdmitted = Boolean(stay && !stay.dischargedAt);
  // A booking to come follows the patient to their current room. A finished one keeps the room it was in.
  const ownRoom = row.status === 'SCHEDULED' && isAdmitted ? roomOf(stay) : row.placeName;
  return {
    ...row,
    patientId: row.patientId ?? undefined,
    treatmentId: row.treatmentId ?? undefined,
    staffId: row.staffId ?? undefined,
    therapyRoomId: row.therapyRoomId ?? undefined,
    date,
    placeName: row.place === 'PATIENT_ROOM' ? ownRoom : (therapyRoom?.name ?? row.placeName),
    problems: findProblems({
      ...row,
      isUpcoming: row.status === 'SCHEDULED' && date >= todayLocal(),
      hasTherapyRoom: therapyRoom !== null,
      isAdmitted,
      givenIn: treatment?.givenIn,
    }),
  };
}

export async function listAppointments(db: Db, hospitalId: string): Promise<Appointment[]> {
  return (await db.appointment.findMany({ where: { hospitalId }, include: withDetails, ...newestFirst })).map(toAppointment);
}

async function getAppointment(db: Db, hospitalId: string, id: string): Promise<Row> {
  const row = await db.appointment.findFirst({ where: { id, hospitalId }, include: withDetails });
  if (!row) throw notFound('The appointment');
  return row;
}

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use 24-hour time, like 14:30');
const acceptedClashes = z.array(text).max(500).default([]).describe('The overlaps to allow, each as kind:appointmentId from the 409 reply');

export const appointmentInput = z.strictObject({
  patientId: text,
  treatmentId: text.describe('Empty if it is not on the price list'),
  appointmentType: text.describe('What it is for. Taken from the treatment when there is one.'),
  date: isoDate,
  startTime: clock,
  endTime: clock,
  staffId: text,
  place: z.enum(PLACES),
  therapyRoomId: text.describe('Only with place THERAPY_ROOM'),
  notes: text,
  acceptedClashes,
});
type Input = z.infer<typeof appointmentInput>;

/** Finds everything the form refers to, only within this hospital, and checks the place suits the treatment. */
async function resolve(db: Db, hospitalId: string, input: Input) {
  const find = async <T>(id: string, what: string, load: (where: { id: string; hospitalId: string }) => Promise<T | null>) => {
    if (!id) return undefined;
    const found = await load({ id, hospitalId });
    if (!found) throw notFound(what);
    return found;
  };
  const patient = await find(input.patientId, 'The patient record', (where) => db.patient.findFirst({ where, include: withDetails.patient.select }));
  const treatment = await find(input.treatmentId, 'The treatment', (where) => db.treatment.findFirst({ where }));
  const staff = await find(input.staffId, 'The staff member', (where) => db.staff.findFirst({ where }));
  const isTherapyRoom = input.place === 'THERAPY_ROOM';
  const room = await find(isTherapyRoom ? input.therapyRoomId : '', 'The therapy room', (where) => db.therapyRoom.findFirst({ where }));

  if (!isPlaceAllowed(input.place, treatment?.givenIn)) {
    throw new AppError(`${treatment!.treatmentName} can't be given there. Where it can be given is set under Treatments.`);
  }
  if (isTherapyRoom && !room) throw new AppError('Choose a therapy room.');
  const [stay] = patient?.admissions ?? [];
  if (input.place === 'PATIENT_ROOM' && (!stay || stay.dischargedAt)) {
    throw new AppError("The patient's own room can only be used while they are admitted.");
  }
  return {
    patient, treatment, staff,
    place: {
      place: input.place,
      therapyRoomId: room?.id ?? null,
      placeName: isTherapyRoom ? room!.name : input.place === 'PATIENT_ROOM' ? roomOf(stay) : '',
    },
    capacity: room?.capacity ?? 1,
  };
}

type Candidate = Omit<Slot, 'status' | 'patientId' | 'staffId' | 'therapyRoomId'> & {
  patientId: string | null;
  staffId: string | null;
  therapyRoomId: string | null;
};

/**
 * Refuses overlaps the user hasn't accepted. Runs inside the hospital's one-at-a-time transaction, so of
 * two people booking the same slot at once, the second is always warned. Gives the name to record.
 */
async function checkClashes(db: Db, hospitalId: string, candidate: Candidate, capacity: number, accepted: string[], userName: string): Promise<string> {
  const rows = await db.appointment.findMany({ where: { hospitalId, date: toDbDate(candidate.date) }, include: withDetails });
  const booking = {
    ...candidate,
    patientId: candidate.patientId ?? undefined,
    staffId: candidate.staffId ?? undefined,
    therapyRoomId: candidate.therapyRoomId ?? undefined,
  };
  const clashes = findClashes(booking, rows.map(toAppointment), capacity);
  if (clashes.some((clash) => !accepted.includes(clashKey(clash)))) {
    throw new AppError('This overlaps another booking. Change it, or confirm that both can go ahead.', 409, { clashes });
  }
  return clashes.length > 0 ? userName : '';
}

export async function addAppointment(db: Db, hospitalId: string, input: Input, userName: string): Promise<Appointment> {
  const { place, capacity, ...found } = await resolve(db, hospitalId, input);
  const booking = { id: newAppointmentId(), ...buildAppointment(input, found), ...place };
  const overlapAcceptedBy = await checkClashes(db, hospitalId, booking, capacity, input.acceptedClashes, userName);
  return toAppointment(
    await db.appointment.create({
      data: { ...booking, overlapAcceptedBy, hospitalId, date: toDbDate(booking.date) },
      include: withDetails,
    })
  );
}

export const statusChange = z.strictObject({ status: z.enum(APPOINTMENT_STATUSES), acceptedClashes });
export const appointmentChange = z.union([statusChange, appointmentInput]);

export function changeAppointment(db: Db, hospitalId: string, id: string, change: z.infer<typeof appointmentChange>, userName: string) {
  return 'status' in change
    ? setAppointmentStatus(db, hospitalId, id, change, userName)
    : editAppointment(db, hospitalId, id, change, userName);
}

async function editAppointment(db: Db, hospitalId: string, id: string, input: Input, userName: string): Promise<Appointment> {
  const row = await getAppointment(db, hospitalId, id);
  if (row.status !== 'SCHEDULED') throw new AppError('Only a scheduled appointment can be changed. Reopen it first.');
  const { place, capacity, ...found } = await resolve(db, hospitalId, input);
  const booking = { id, ...buildAppointment(input, found), ...place };
  // Names saved with the booking stay, even if the treatment was renamed or the person isn't on the staff list.
  if (booking.patientId === row.patientId) Object.assign(booking, { patientName: row.patientName, uhid: row.uhid });
  if (booking.treatmentId && booking.treatmentId === row.treatmentId) booking.appointmentType = row.appointmentType;
  if (!booking.staffId && !row.staffId) booking.therapistOrDoctor = row.therapistOrDoctor;
  const overlapAcceptedBy = await checkClashes(db, hospitalId, booking, capacity, input.acceptedClashes, userName);
  const { id: _, ...data } = booking;
  return toAppointment(
    await db.appointment.update({
      where: { id },
      data: { ...data, overlapAcceptedBy, timeSlot: '', date: toDbDate(booking.date) },
      include: withDetails,
    })
  );
}

async function setAppointmentStatus(
  db: Db, hospitalId: string, id: string, { status, acceptedClashes: accepted }: z.infer<typeof statusChange>, userName: string
): Promise<Appointment> {
  const row = await getAppointment(db, hospitalId, id);
  const data: Prisma.AppointmentUpdateInput = { status };
  // A cancelled slot may have been given to someone else since.
  if (status === 'SCHEDULED' && row.status === 'CANCELLED') {
    const { therapyRoom } = row;
    const booking = { ...row, date: fromDbDate(row.date), placeName: therapyRoom?.name ?? row.placeName };
    data.overlapAcceptedBy = await checkClashes(db, hospitalId, booking, therapyRoom?.capacity ?? 1, accepted, userName);
  }
  if (status === 'COMPLETED' && row.status !== 'COMPLETED' && row.place === 'PATIENT_ROOM') {
    data.placeName = roomOf(row.patient?.admissions[0]) || row.placeName;
  }
  return toAppointment(await db.appointment.update({ where: { id }, data, include: withDetails }));
}
