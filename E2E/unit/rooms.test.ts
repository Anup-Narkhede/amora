import { describe, expect, it } from 'vitest';
import {
  admitPatient, countOccupiedBeds, createRoom, normalizeRoom, releaseBed, toggleRoomStatus,
} from '@/features/rooms/logic';
import { patient, room } from '../fixtures/records';

const suresh = patient({ id: 'pat-2', fullName: 'Suresh Kale', uhid: 'UHID-2026-0002' });

describe('normalizeRoom', () => {
  it('fills in an empty record', () =>
    expect(normalizeRoom({}, 1)).toMatchObject({ id: 'rm-2', roomNumber: '102', dailyRate: 2000, bedCapacity: 1, status: 'AVAILABLE' }));
  it('B7: the bed count wins over a stale status', () =>
    expect(normalizeRoom({ bedCapacity: 2, occupiedBeds: 1, status: 'OCCUPIED' }).status).toBe('AVAILABLE'));
  it('treats an occupied room without a count as full', () =>
    expect(normalizeRoom({ bedCapacity: 3, status: 'FULLY OCCUPIED' }).occupiedBeds).toBe(3));
  it('limits the count to the capacity', () =>
    expect(normalizeRoom({ bedCapacity: 2, occupiedBeds: 9 }).occupiedBeds).toBe(2));
});

describe('admitPatient', () => {
  it('fills the bed without changing the input', () => {
    const rooms = [room(), room({ id: 'rm-2', roomNumber: '102' })];
    const result = admitPatient(rooms, 'rm-1', patient());
    expect(result[0]).toMatchObject({ occupiedBeds: 1, status: 'OCCUPIED', patientName: 'Ramesh Patil' });
    expect(result[1]).toBe(rooms[1]);
    expect(rooms[0].occupiedBeds).toBe(0);
  });
  it('refuses a full room and leaves it unchanged', () => {
    const rooms = [room({ occupiedBeds: 1 })];
    expect(() => admitPatient(rooms, 'rm-1', patient())).toThrow('full bed capacity');
    expect(rooms[0].occupiedBeds).toBe(1);
  });
  it('refuses to mix genders in a shared room', () => {
    const rooms = admitPatient([room({ bedCapacity: 2 })], 'rm-1', patient());
    expect(() => admitPatient(rooms, 'rm-1', { ...suresh, gender: 'FEMALE' })).toThrow('Ward Sharing Rule');
  });
  it('refuses an unknown room', () => expect(() => admitPatient([], 'x', patient())).toThrow('valid room'));
});

describe('releaseBed', () => {
  it('B7: frees one of two beds and keeps the other patient', () => {
    let rooms = [room({ bedCapacity: 2 })];
    rooms = admitPatient(rooms, 'rm-1', patient());
    rooms = admitPatient(rooms, 'rm-1', suresh);
    expect(rooms[0].status).toBe('OCCUPIED');
    const [after] = releaseBed(rooms, patient());
    expect(after).toMatchObject({ occupiedBeds: 1, status: 'AVAILABLE', patientName: 'Suresh Kale', currentOccupantGender: 'MALE' });
    expect(after.occupants).toHaveLength(1);
  });
  it('clears the room when the last patient leaves', () => {
    const rooms = admitPatient([room()], 'rm-1', patient());
    expect(releaseBed(rooms, patient())[0]).toMatchObject({ occupiedBeds: 0, status: 'AVAILABLE', patientName: '', currentOccupantGender: '' });
  });
  it('only frees the patient’s own room when another shows the same name', () => {
    const rooms = admitPatient([room({ id: 'other', patientName: 'Ramesh Patil', occupiedBeds: 1 }), room()], 'rm-1', patient());
    const after = releaseBed(rooms, patient());
    expect(after.map((item) => item.occupiedBeds)).toEqual([1, 0]);
  });
  it('uses the room number for older records without occupants', () => {
    const rooms = [room({ roomNumber: 'Bed 5', occupiedBeds: 1 })];
    expect(releaseBed(rooms, patient({ careStatus: 'IPD Hospitalized (Room Bed 5 (Suite))' }))[0].occupiedBeds).toBe(0);
  });
  it('changes nothing when the patient has no bed', () => {
    const rooms = [room()];
    expect(releaseBed(rooms, patient())).toBe(rooms);
  });
});

describe('createRoom', () => {
  const input = { roomNumber: ' 201 ', roomType: 'Suite', dailyRate: '2500', bedCapacity: '2' };
  it('creates an empty room', () =>
    expect(createRoom(input, [])).toMatchObject({ roomNumber: '201', dailyRate: 2500, bedCapacity: 2, status: 'AVAILABLE' }));
  it('rejects duplicates and bad values', () => {
    expect(() => createRoom({ ...input, roomNumber: '101' }, [room()])).toThrow('already exists');
    expect(() => createRoom({ ...input, roomNumber: '' }, [])).toThrow('valid room');
    expect(() => createRoom({ ...input, dailyRate: '-1' }, [])).toThrow('Daily tariff');
  });
});

it('countOccupiedBeds adds up every room', () => {
  expect(countOccupiedBeds([room({ occupiedBeds: 1 }), room({ bedCapacity: 4, occupiedBeds: 3 }), room()])).toBe(4);
  expect(countOccupiedBeds([])).toBe(0);
});

it('toggleRoomStatus holds and releases every bed', () => {
  const held = toggleRoomStatus(room({ bedCapacity: 2 }));
  expect(held).toMatchObject({ status: 'OCCUPIED', occupiedBeds: 2, patientName: 'Manual Hold' });
  expect(toggleRoomStatus(held)).toMatchObject({ status: 'AVAILABLE', occupiedBeds: 0, patientName: '' });
});
