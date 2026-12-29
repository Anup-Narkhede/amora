import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';
import type { GivenIn, Treatment } from '../treatments/logic';

export const PLACES = ['NONE', 'THERAPY_ROOM', 'PATIENT_ROOM'] as const;
export type Place = (typeof PLACES)[number];
export const APPOINTMENT_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;

export interface Appointment {
  id: string;
  /** Missing for a walk-in. */
  patientId?: string;
  patientName: string;
  uhid: string;
  appointmentType: string;
  treatmentId?: string;
  date: string;
  /** 24-hour, like 09:30. Empty when an old booking's time couldn't be read. */
  startTime: string;
  endTime: string;
  /** What an old booking had as its time. */
  timeSlot: string;
  staffId?: string;
  therapistOrDoctor: string;
  place: Place;
  therapyRoomId?: string;
  /** Such as "Therapy Room 1", or "Room 101" for the patient's own room. */
  placeName: string;
  overlapAcceptedBy: string;
  status: (typeof APPOINTMENT_STATUSES)[number];
  notes: string;
  /** What staff need to fix, such as a new place after the patient went home. */
  problems: string[];
}

export interface AppointmentInput {
  patientId: string;
  /** Empty for something that isn't on the price list. Then `appointmentType` says what. */
  treatmentId: string;
  appointmentType: string;
  date: string;
  startTime: string;
  endTime: string;
  staffId: string;
  place: Place;
  therapyRoomId: string;
  notes: string;
  /** The overlaps the user has seen and accepted. */
  acceptedClashes: string[];
}

// ---- Times

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** ("10:00", 45) → "10:45". Null when it isn't on the same day. */
export function addMinutes(time: string, minutes: number): string | null {
  if (!CLOCK.test(time) || !Number.isInteger(minutes) || minutes <= 0) return null;
  const end = toMinutes(time) + minutes;
  return end < 24 * 60 ? `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}` : null;
}

export const minutesBetween = (start: string, end: string) => toMinutes(end) - toMinutes(start);

/** "14:05" → "2:05 PM" */
export function formatClock(time: string): string {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? 'AM' : 'PM'}`;
}

export const formatTimes = ({ startTime, endTime, timeSlot }: Pick<Appointment, 'startTime' | 'endTime' | 'timeSlot'>) =>
  startTime ? `${formatClock(startTime)} – ${formatClock(endTime)}` : timeSlot;

/** Earliest first. Times that couldn't be read come last. */
export const byTime = (a: Pick<Appointment, 'startTime' | 'endTime'>, b: Pick<Appointment, 'startTime' | 'endTime'>) =>
  (a.startTime || '99').localeCompare(b.startTime || '99') || a.endTime.localeCompare(b.endTime);

/** Reads a treatment's duration: "45 Mins", "1 hour", "1 hr 30 min". Null when it isn't clear, like "45-60 mins". */
export function readMinutes(duration: string): number | null {
  const match = /^(?:(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?))?\s*(?:(\d+)\s*(?:m|mins?|minutes?)?)?\.?$/i.exec(duration.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const minutes = Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
  return Number.isInteger(minutes) && minutes > 0 && minutes < 24 * 60 ? minutes : null;
}

// ---- Places

const ALLOWED: Record<GivenIn, readonly Place[]> = {
  NOT_SET: PLACES,
  THERAPY_ROOM: ['THERAPY_ROOM'],
  PATIENT_ROOM: ['PATIENT_ROOM'],
  EITHER: ['THERAPY_ROOM', 'PATIENT_ROOM'],
  NO_ROOM: ['NONE'],
};

export const isPlaceAllowed = (place: Place, givenIn: GivenIn = 'NOT_SET') => ALLOWED[givenIn].includes(place);

/** What needs fixing on a booking that's still to come. */
export function findProblems(booking: {
  isUpcoming: boolean;
  startTime: string;
  timeSlot: string;
  appointmentType: string;
  place: Place;
  hasTherapyRoom: boolean;
  isAdmitted: boolean;
  givenIn?: GivenIn;
}): string[] {
  if (!booking.isUpcoming) return [];
  const problems: string[] = [];
  if (!booking.startTime) problems.push(`The time "${booking.timeSlot}" couldn't be read. Edit the booking to set it.`);
  if (!isPlaceAllowed(booking.place, booking.givenIn)) {
    problems.push(`${booking.appointmentType} can't be given here any more. Choose another place.`);
  } else if (booking.place === 'PATIENT_ROOM' && !booking.isAdmitted) {
    problems.push('The patient is no longer admitted. Choose another place.');
  } else if (booking.place === 'THERAPY_ROOM' && !booking.hasTherapyRoom) {
    problems.push('The therapy room no longer exists. Choose another place.');
  }
  return problems;
}

// ---- Overlaps

export interface Clash {
  kind: 'ROOM' | 'STAFF' | 'PATIENT';
  appointmentId: string;
  /** The room, or person, booked twice. */
  what: string;
  patientName: string;
  startTime: string;
  endTime: string;
}

export type Slot = Pick<
  Appointment,
  'id' | 'patientId' | 'patientName' | 'date' | 'startTime' | 'endTime' | 'staffId' | 'therapistOrDoctor' | 'place' | 'therapyRoomId' | 'placeName' | 'status'
>;

export const clashKey = ({ kind, appointmentId }: Clash) => `${kind}:${appointmentId}`;

/**
 * Bookings that need the same therapy room, person or patient at the same time. Ending exactly when
 * another starts is fine. Therapy in patients' own rooms never competes for the room, as each patient
 * has their own bed. Used by both the form and the server, so they always agree.
 */
export function findClashes(booking: Omit<Slot, 'status'>, others: Slot[], roomCapacity = 1): Clash[] {
  if (!booking.startTime) return [];
  const overlapping = others.filter(
    (other) =>
      other.id !== booking.id &&
      other.date === booking.date &&
      other.status !== 'CANCELLED' &&
      other.startTime !== '' &&
      other.startTime < booking.endTime &&
      booking.startTime < other.endTime
  );
  const clash = (kind: Clash['kind'], what: string) => ({ id, patientName, startTime, endTime }: Slot): Clash => ({
    kind, appointmentId: id, what, patientName, startTime, endTime,
  });

  // A room for two is full only while two others are in it at the same moment, which begins when one arrives.
  const inRoom = overlapping.filter(
    (other) => booking.place === 'THERAPY_ROOM' && other.place === 'THERAPY_ROOM' && other.therapyRoomId === booking.therapyRoomId
  );
  const arrivals = [booking, ...inRoom].map(({ startTime }) => (startTime > booking.startTime ? startTime : booking.startTime));
  const crowds = arrivals.map((moment) => inRoom.filter((other) => other.startTime <= moment && moment < other.endTime));
  const tooMany = new Set(crowds.filter((crowd) => crowd.length >= roomCapacity).flat());

  return [
    ...inRoom.filter((other) => tooMany.has(other)).map(clash('ROOM', booking.placeName)),
    ...overlapping.filter((other) => booking.staffId && other.staffId === booking.staffId).map(clash('STAFF', booking.therapistOrDoctor)),
    ...overlapping.filter((other) => booking.patientId && other.patientId === booking.patientId).map(clash('PATIENT', booking.patientName)),
  ];
}

export function describeClash({ kind, what, patientName, startTime, endTime }: Clash): string {
  const when = `${formatClock(startTime)} – ${formatClock(endTime)}`;
  return kind === 'PATIENT' ? `${what} already has a booking, ${when}` : `${what} is booked for ${patientName}, ${when}`;
}

// ---- Bookings

/** The parts of a booking that come from the form, checked. The place and overlaps are checked on their own. */
export function buildAppointment(
  input: AppointmentInput,
  { patient, treatment, staff }: {
    patient?: Pick<Patient, 'id' | 'fullName' | 'uhid'>;
    treatment?: Pick<Treatment, 'id' | 'treatmentName'>;
    staff?: { id: string; staffName: string };
  }
) {
  const appointmentType = treatment?.treatmentName ?? input.appointmentType.trim();
  if (!appointmentType) throw new AppError('Say what the appointment is for.');
  if (!input.date) throw new AppError('Please choose an appointment date.');
  if (!CLOCK.test(input.startTime) || !CLOCK.test(input.endTime)) throw new AppError('Choose a start time and how long it takes.');
  if (input.endTime <= input.startTime) throw new AppError('It must end after it starts, and before midnight.');
  return {
    patientId: patient?.id ?? null,
    patientName: patient?.fullName ?? 'Walk-in Patient',
    uhid: patient?.uhid ?? 'PAT-WALKIN',
    treatmentId: treatment?.id ?? null,
    appointmentType,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    staffId: staff?.id ?? null,
    therapistOrDoctor: staff?.staffName ?? 'Not assigned',
    notes: input.notes.trim(),
  };
}

export const newAppointmentId = () => newId('apt');
