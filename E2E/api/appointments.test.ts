import { describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '@/lib/dates';
import { Client, demoHospital } from './client';

const TODAY = todayLocal();

/** A hospital with two registered patients, and a short way to book. */
async function clinic() {
  const hospital = await demoHospital();
  const { client } = hospital;
  const find = async (path: string, name: string) =>
    (await client.get(path)).data.find((item: any) => (item.name ?? item.treatmentName ?? item.staffName ?? item.fullName) === name).id as string;
  const [ekta, santosh, room1, room2, anand, priya] = await Promise.all([
    find('patients', 'Ekta Tyagi'), find('patients', 'Santosh Raskar'), find('therapy-rooms', 'Therapy Room 1'), find('therapy-rooms', 'Therapy Room 2'),
    find('staff', 'Anand'), find('staff', 'Priya Sharma'),
  ]);
  const details = (more: object = {}) => ({
    patientId: ekta, treatmentId: '', appointmentType: 'Therapy', date: TODAY, startTime: '10:00', endTime: '11:00', staffId: anand,
    place: 'THERAPY_ROOM', therapyRoomId: room1, notes: '', ...more,
  });
  const book = (more: object = {}) => client.post('appointments', details(more));
  const other = { patientId: santosh, staffId: priya };
  return { ...hospital, find, details, book, other, ekta, santosh, room1, room2, anand, priya };
}

describe('booking', () => {
  it('any time is fine until something overlaps, and nothing is saved then', async () => {
    const { client, book, other } = await clinic();
    expect((await book({ startTime: '10:07', endTime: '10:52' })).data).toMatchObject({ startTime: '10:07', endTime: '10:52', placeName: 'Therapy Room 1', therapistOrDoctor: 'Anand', problems: [] });
    const reply = await book({ ...other, startTime: '10:30', endTime: '11:30' });
    expect(reply.status).toBe(409);
    expect(reply.data.clashes).toMatchObject([{ kind: 'ROOM', what: 'Therapy Room 1', patientName: 'Ekta Tyagi', startTime: '10:07' }]);
    expect((await client.get('appointments')).data).toHaveLength(1);
    expect((await book({ ...other, startTime: '10:52', endTime: '11:30' })).status).toBe(200);
  });
  it('"Book anyway" allows only the overlaps that were shown, and is recorded', async () => {
    const { client, book, other, room2, santosh } = await clinic();
    const { data: first } = await book();
    const accepted = [`ROOM:${first.id}`];
    // The same therapist too: that wasn't shown, so it's asked again.
    expect((await book({ patientId: santosh, acceptedClashes: accepted })).status).toBe(409);
    expect((await book({ ...other, acceptedClashes: accepted })).data.overlapAcceptedBy).toBe('Dr. Vivek Tyagi');
    // Accepting something that no longer overlaps records nothing.
    expect((await book({ patientId: '', staffId: '', therapyRoomId: room2, acceptedClashes: accepted })).data.overlapAcceptedBy).toBe('');
    const { data: log } = await client.get('audit?kind=CHANGE');
    expect(log.entries.some((entry: any) => entry.staffName === 'Dr. Vivek Tyagi' && JSON.stringify(entry.details).includes(accepted[0]))).toBe(true);
  });
  it('of two people booking at the same moment, one is warned', async () => {
    const { book, other } = await clinic();
    const replies = await Promise.all([book(), book(other)]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
  });
  it('refuses impossible times', async () => {
    const { book } = await clinic();
    for (const [startTime, endTime] of [['11:00', '10:00'], ['10:00', '10:00'], ['23:30', '00:15'], ['23:30', '24:15'], ['', '10:00'], ['9:00', '10:00']]) {
      expect((await book({ startTime, endTime })).status, `${startTime}-${endTime}`).toBe(400);
    }
  });
  it('never checks, shows or uses another hospital', async () => {
    const [one, two] = [await clinic(), await clinic()];
    await one.book();
    expect((await two.book()).status).toBe(200);
    for (const more of [{ therapyRoomId: one.room1 }, { staffId: one.anand }, { patientId: one.ekta }]) {
      expect((await two.book({ startTime: '15:00', endTime: '16:00', ...more })).status).toBe(404);
    }
    const [booking] = (await one.client.get('appointments')).data;
    expect((await two.client.call('PATCH', `appointments/${booking.id}`, { status: 'CANCELLED' })).status).toBe(404);
    expect((await two.client.call('DELETE', `therapy-rooms/${one.room1}`)).status).toBe(404);
  });
});

describe('changing a booking', () => {
  it('never clashes with itself, and warns about others', async () => {
    const { client, details, book, other } = await clinic();
    const { data: first } = await book();
    await book({ ...other, startTime: '12:00', endTime: '13:00' });
    const edit = (more: object) => client.call('PATCH', `appointments/${first.id}`, details(more));
    expect((await edit({ startTime: '10:30', endTime: '11:30' })).data).toMatchObject({ id: first.id, startTime: '10:30' });
    const late = { startTime: '12:30', endTime: '13:30' };
    const reply = await edit(late);
    expect(reply.data.clashes).toHaveLength(1);
    const accepted = reply.data.clashes.map((clash: any) => `${clash.kind}:${clash.appointmentId}`);
    expect((await edit({ ...late, acceptedClashes: accepted })).data.overlapAcceptedBy).toBe('Dr. Vivek Tyagi');
    expect((await edit({ startTime: '15:00', endTime: '16:00' })).data.overlapAcceptedBy).toBe('');
  });
  it('a cancelled slot is free, and reopening checks it again', async () => {
    const { client, details, book, other } = await clinic();
    const { data: first } = await book();
    const set = (more: object) => client.call('PATCH', `appointments/${first.id}`, more);
    await set({ status: 'CANCELLED' });
    expect((await set(details())).data.error).toContain('Reopen');
    const { data: second } = await book(other);
    expect((await set({ status: 'SCHEDULED' })).status).toBe(409);
    expect((await set({ status: 'SCHEDULED', acceptedClashes: [`ROOM:${second.id}`] })).data).toMatchObject({ status: 'SCHEDULED', overlapAcceptedBy: 'Dr. Vivek Tyagi' });
  });
  it('keeps the names saved with the booking', async () => {
    const { client, details, book, anand } = await clinic();
    const { data: booking } = await book();
    await client.call('DELETE', `staff/${anand}`);
    const { data } = await client.call('PATCH', `appointments/${booking.id}`, details({ staffId: '', notes: 'new' }));
    expect(data).toMatchObject({ therapistOrDoctor: 'Anand', notes: 'new' });
  });
});

describe('therapy in the patient’s own room', () => {
  const own = { place: 'PATIENT_ROOM', therapyRoomId: '' };
  it('needs an admitted patient, and follows them until it is done', async () => {
    const { client, book, ekta, roomId } = await clinic();
    expect((await book(own)).data.error).toContain('while they are admitted');
    expect((await book({ ...own, patientId: '' })).status).toBe(400);
    const beds = async () => (await client.get('rooms')).data.map((room: any) => room.occupiedBeds);
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    const before = await beds();
    const { data: done } = await book({ ...own, startTime: '08:00', endTime: '09:00' });
    const { data: next } = await book(own);
    expect(next.placeName).toBe('Room 101');
    expect(await beds()).toEqual(before);
    await client.call('PATCH', `appointments/${done.id}`, { status: 'COMPLETED' });

    const get = async (id: string) => (await client.get('appointments')).data.find((item: any) => item.id === id);
    await client.call('DELETE', `patients/${ekta}/admission`);
    expect((await get(next.id))).toMatchObject({ status: 'SCHEDULED', problems: [expect.stringContaining('no longer admitted')] });
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('103') });
    expect(await get(next.id)).toMatchObject({ placeName: 'Room 103', problems: [] });
    expect(await get(done.id)).toMatchObject({ placeName: 'Room 101', problems: [] });
  });
});

describe('where a treatment can be given', () => {
  it('is set by staff, checked by the server, and flags bookings to come', async () => {
    const { client, book, find, other } = await clinic();
    const janu = await find('treatments', 'Janu Basti'); // not tagged yet
    const tag = (givenIn: string) => client.call('PATCH', `treatments/${janu}`, { givenIn });
    const { data: upcoming } = await book({ treatmentId: janu });
    const { data: past } = await book({ treatmentId: janu, date: addDays(TODAY, -1) });
    const { data: finished } = await book({ treatmentId: janu, startTime: '07:00', endTime: '08:00' });
    await client.call('PATCH', `appointments/${finished.id}`, { status: 'COMPLETED' });
    expect((await book({ ...other, treatmentId: janu, place: 'NONE' })).data).toMatchObject({ appointmentType: 'Janu Basti', problems: [] });

    expect((await tag('NO_ROOM')).data.givenIn).toBe('NO_ROOM');
    expect((await tag('ANYWHERE')).status).toBe(400);
    expect((await book({ treatmentId: janu, startTime: '15:00', endTime: '16:00' })).data.error).toContain("can't be given there");
    const { data } = await client.get('appointments');
    const problems = (id: string) => data.find((item: any) => item.id === id).problems.length;
    expect([upcoming, past, finished].map((item) => problems(item.id))).toEqual([1, 0, 0]);

    await client.call('DELETE', `treatments/${janu}`);
    expect((await client.get('appointments')).data.find((item: any) => item.id === upcoming.id)).toMatchObject({ appointmentType: 'Janu Basti', problems: [] });
  });
});

it('a therapy room can be renamed, but not deleted while it is booked', async () => {
  const { client, book, room1 } = await clinic();
  const { data: booking } = await book();
  await client.call('PATCH', `therapy-rooms/${room1}`, { name: 'Shirodhara Room', capacity: 1 });
  expect((await client.get('appointments')).data[0].placeName).toBe('Shirodhara Room');
  expect((await client.call('DELETE', `therapy-rooms/${room1}`)).data.error).toContain('1 upcoming appointment.');
  await client.call('PATCH', `appointments/${booking.id}`, { status: 'COMPLETED' });
  expect((await client.call('DELETE', `therapy-rooms/${room1}`)).status).toBe(200);
  expect((await client.get('appointments')).data[0].placeName).toBe('Shirodhara Room');
  expect((await client.post('therapy-rooms', { name: 'therapy room 2', capacity: 1 })).data.error).toContain('already exists');
});

it('staff need permission to change therapy rooms, tags and bookings', async () => {
  const { client, hospitalId, anand: anandId, room1, details, find } = await clinic();
  const current = (await client.get('staff')).data.find((item: any) => item.id === anandId).permissions;
  expect((await client.call('PATCH', `staff/${anandId}`, { permissions: { ...current, opd: { view: true, edit: false } } })).status).toBe(200);
  const anand = new Client();
  await anand.signIn(hospitalId, 'Anand');
  expect((await anand.get('therapy-rooms')).data).toHaveLength(2);
  expect((await anand.call('DELETE', `therapy-rooms/${room1}`)).status).toBe(403);
  expect((await anand.call('PATCH', `treatments/${await find('treatments', 'Shirodhara')}`, { givenIn: 'NO_ROOM' })).status).toBe(403);
  expect((await anand.post('appointments', details())).status).toBe(403);
});
