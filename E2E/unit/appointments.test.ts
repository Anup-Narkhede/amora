import { describe, expect, it } from 'vitest';
import {
  addMinutes, buildAppointment, byTime, clashKey, describeClash, findClashes, findProblems, formatTimes, isPlaceAllowed, readMinutes,
  type AppointmentInput, type Slot,
} from '@/features/appointments/logic';
import { checkTherapyRoom } from '@/features/therapy-rooms/logic';
import { patient } from '../fixtures/records';

const slot = (id: string, startTime: string, endTime: string, more: Partial<Slot> = {}): Slot => ({
  id, startTime, endTime, date: '2026-12-29', patientId: `patient-${id}`, patientName: `Patient ${id}`, staffId: `staff-${id}`,
  therapistOrDoctor: `Staff ${id}`, place: 'THERAPY_ROOM', therapyRoomId: 'r1', placeName: 'Therapy Room 1', status: 'SCHEDULED', ...more,
});
const kinds = (booking: Slot, others: Slot[], capacity = 1) => findClashes(booking, others, capacity).map(clashKey);

describe('findClashes', () => {
  const other = slot('a', '10:00', '11:00');
  it.each([
    ['part of it', '10:30', '11:30'], ['its start', '09:30', '10:01'], ['inside it', '10:15', '10:30'], ['around it', '09:00', '12:00'], ['the same time', '10:00', '11:00'],
  ])('warns when it covers %s', (_, start, end) => expect(kinds(slot('b', start, end), [other])).toEqual(['ROOM:a']));
  it.each([
    ['back-to-back, after', slot('b', '11:00', '12:00')], ['back-to-back, before', slot('b', '09:00', '10:00')],
    ['another room', slot('b', '10:00', '11:00', { therapyRoomId: 'r2' })], ['another day', slot('b', '10:00', '11:00', { date: '2026-12-30' })],
    ['no room', slot('b', '10:00', '11:00', { place: 'NONE', therapyRoomId: undefined })],
  ])('does not warn for %s', (_, booking) => expect(kinds(booking, [other])).toEqual([]));
  it('ignores cancelled bookings, itself, and times that could not be read', () => {
    expect(kinds(slot('b', '10:00', '11:00'), [{ ...other, status: 'CANCELLED' }])).toEqual([]);
    expect(kinds({ ...other, startTime: '10:15' }, [other])).toEqual([]);
    expect(kinds(slot('b', '10:00', '11:00'), [{ ...other, startTime: '', endTime: '' }])).toEqual([]);
    expect(kinds(slot('b', '', ''), [other])).toEqual([]);
  });
  it('counts finished bookings, as the room was in use', () =>
    expect(kinds(slot('b', '10:00', '11:00'), [{ ...other, status: 'COMPLETED' }])).toEqual(['ROOM:a']));
  it('a room for two takes a second booking and warns for a third', () => {
    const second = slot('b', '10:30', '11:30');
    expect(kinds(second, [other], 2)).toEqual([]);
    expect(kinds(slot('c', '10:45', '12:00'), [other, second], 2)).toEqual(['ROOM:a', 'ROOM:b']);
  });
  it('a room for two counts only people there at the same moment', () => {
    const later = slot('b', '11:00', '12:00');
    expect(kinds(slot('c', '10:00', '12:00'), [other, later], 2)).toEqual([]);
  });
  it('warns for the same person or patient in different rooms', () => {
    expect(kinds(slot('b', '10:30', '11:30', { therapyRoomId: 'r2', staffId: 'staff-a' }), [other])).toEqual(['STAFF:a']);
    expect(kinds(slot('b', '10:30', '11:30', { therapyRoomId: 'r2', patientId: 'patient-a' }), [other])).toEqual(['PATIENT:a']);
  });
  it('never links walk-ins, or bookings without a person', () => {
    const nobody = { patientId: undefined, staffId: undefined, therapyRoomId: 'r2' };
    expect(kinds(slot('b', '10:00', '11:00', nobody), [{ ...other, ...nobody, therapyRoomId: 'r1' }])).toEqual([]);
  });
  it('therapy in patients’ own rooms shares the ward but not the therapist', () => {
    const own = { place: 'PATIENT_ROOM', therapyRoomId: undefined, placeName: 'Room 101' } as const;
    expect(kinds(slot('b', '10:00', '11:00', own), [{ ...other, ...own }])).toEqual([]);
    expect(kinds(slot('b', '10:00', '11:00', { ...own, staffId: 'staff-a' }), [{ ...other, ...own }])).toEqual(['STAFF:a']);
  });
  it('says who, where and when', () => {
    const [clash] = findClashes(slot('b', '10:30', '11:30'), [other]);
    expect(describeClash(clash)).toBe('Therapy Room 1 is booked for Patient a, 10:00 AM – 11:00 AM');
    expect(describeClash({ ...clash, kind: 'PATIENT', what: 'Asha' })).toBe('Asha already has a booking, 10:00 AM – 11:00 AM');
  });
});

describe('times', () => {
  it.each([['10:00', 45, '10:45'], ['09:50', 75, '11:05'], ['23:00', 59, '23:59'], ['23:00', 60, null], ['23:30', 45, null], ['', 45, null], ['10:00', 0, null], ['10:00', 1.5, null], ['25:00', 5, null]])(
    'addMinutes(%j, %j) → %j', (time, minutes, expected) => expect(addMinutes(time, minutes)).toBe(expected));
  it.each([['45 Mins', 45], ['60 mins', 60], ['30', 30], ['1 hour', 60], ['1.5 hrs', 90], ['1 hr 30 min', 90], ['2h', 120], ['', null], ['45-60 mins', null], ['As needed', null], ['0 mins', null], ['3 days', null]])(
    'readMinutes(%j) → %j', (text, expected) => expect(readMinutes(text)).toBe(expected));
  it('sorts by the clock, not the alphabet, with unread times last', () => {
    const times = [{ startTime: '14:00', endTime: '14:30' }, { startTime: '', endTime: '' }, { startTime: '10:00', endTime: '10:30' }, { startTime: '09:00', endTime: '10:00' }];
    expect(times.sort(byTime).map((item) => item.startTime)).toEqual(['09:00', '10:00', '14:00', '']);
  });
  it('shows old text when the time could not be read', () => {
    expect(formatTimes({ startTime: '00:15', endTime: '12:05', timeSlot: '' })).toBe('12:15 AM – 12:05 PM');
    expect(formatTimes({ startTime: '', endTime: '', timeSlot: 'after lunch' })).toBe('after lunch');
  });
});

describe('places', () => {
  it.each([
    ['NOT_SET', ['NONE', 'THERAPY_ROOM', 'PATIENT_ROOM']], ['THERAPY_ROOM', ['THERAPY_ROOM']], ['PATIENT_ROOM', ['PATIENT_ROOM']],
    ['EITHER', ['THERAPY_ROOM', 'PATIENT_ROOM']], ['NO_ROOM', ['NONE']],
  ] as const)('a treatment tagged %s allows only %j', (tag, expected) =>
    expect((['NONE', 'THERAPY_ROOM', 'PATIENT_ROOM'] as const).filter((place) => isPlaceAllowed(place, tag))).toEqual(expected));
  const booking = { isUpcoming: true, startTime: '10:00', timeSlot: '', appointmentType: 'Nasya', place: 'PATIENT_ROOM', hasTherapyRoom: false, isAdmitted: true } as const;
  it('flags what needs a new place, only while it is still to come', () => {
    expect(findProblems(booking)).toEqual([]);
    expect(findProblems({ ...booking, isAdmitted: false })[0]).toContain('no longer admitted');
    expect(findProblems({ ...booking, givenIn: 'THERAPY_ROOM' })[0]).toContain("can't be given here");
    expect(findProblems({ ...booking, place: 'THERAPY_ROOM' })[0]).toContain('no longer exists');
    expect(findProblems({ ...booking, startTime: '', timeSlot: 'noon' })[0]).toContain('"noon"');
    expect(findProblems({ ...booking, isAdmitted: false, isUpcoming: false })).toEqual([]);
  });
});

describe('buildAppointment', () => {
  const input: AppointmentInput = {
    patientId: '', treatmentId: '', appointmentType: ' Review ', date: '2026-12-29', startTime: '10:00', endTime: '10:30', staffId: '', place: 'NONE', therapyRoomId: '', notes: ' x ', acceptedClashes: [],
  };
  it('books a registered or walk-in patient', () => {
    expect(buildAppointment(input, { patient: patient() })).toMatchObject({ patientName: 'Ramesh Patil', appointmentType: 'Review', therapistOrDoctor: 'Not assigned', notes: 'x' });
    expect(buildAppointment(input, { treatment: { id: 't', treatmentName: 'Nasya' } })).toMatchObject({ patientName: 'Walk-in Patient', uhid: 'PAT-WALKIN', appointmentType: 'Nasya' });
  });
  it('refuses missing or impossible details', () => {
    expect(() => buildAppointment({ ...input, date: '' }, {})).toThrow('date');
    expect(() => buildAppointment({ ...input, appointmentType: ' ' }, {})).toThrow('what the appointment is for');
    expect(() => buildAppointment({ ...input, startTime: '' }, {})).toThrow('start time');
    for (const endTime of ['10:00', '09:00', '00:15']) expect(() => buildAppointment({ ...input, endTime }, {})).toThrow('end after it starts');
  });
});

it('checkTherapyRoom needs a new name and a sensible size', () => {
  expect(checkTherapyRoom({ name: ' Room  A ', capacity: 2 }, [])).toEqual({ name: 'Room A', capacity: 2 });
  expect(() => checkTherapyRoom({ name: ' ', capacity: 1 }, [])).toThrow('name');
  expect(() => checkTherapyRoom({ name: 'room a', capacity: 1 }, [{ name: 'Room A' }])).toThrow('already exists');
  for (const capacity of [0, 1.5, 51, NaN]) expect(() => checkTherapyRoom({ name: 'A', capacity }, [])).toThrow('whole number');
});
