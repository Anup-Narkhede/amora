import { describe, expect, it } from 'vitest';
import { checkAdmission, countOccupiedBeds, createRoom, toggleHold } from '@/features/rooms/logic';
import { occupant, patient, room } from '../fixtures/records';

describe('describeRoom', () => {
  it('is available when empty', () =>
    expect(room()).toMatchObject({ occupiedBeds: 0, status: 'AVAILABLE', patientName: '', currentOccupantGender: '' }));
  it('B7: is available while any bed is free', () =>
    expect(room({ bedCapacity: 2 }, [occupant()])).toMatchObject({ occupiedBeds: 1, status: 'AVAILABLE', patientName: 'Ramesh Patil' }));
  it('is occupied when patients and held beds fill it', () =>
    expect(room({ bedCapacity: 2, heldBeds: 1 }, [occupant()])).toMatchObject({ occupiedBeds: 2, status: 'OCCUPIED' }));
  it('explains a hold', () => expect(room({ heldBeds: 1 }).patientName).toBe('Manual Hold'));
});

describe('checkAdmission', () => {
  it('accepts a free bed', () => expect(() => checkAdmission(room(), patient())).not.toThrow());
  it('refuses a full room', () =>
    expect(() => checkAdmission(room({}, [occupant()]), patient())).toThrow('full bed capacity'));
  it('refuses to mix genders in a shared room', () => {
    const shared = room({ bedCapacity: 2 }, [occupant('MALE')]);
    expect(() => checkAdmission(shared, patient({ gender: 'FEMALE' }))).toThrow('Ward Sharing Rule');
    expect(() => checkAdmission(shared, patient({ gender: 'MALE' }))).not.toThrow();
  });
});

describe('toggleHold', () => {
  it('holds every free bed', () => {
    expect(toggleHold(room({ bedCapacity: 3 }), 0)).toBe(3);
    expect(toggleHold(room({ bedCapacity: 3 }, [occupant()]), 0)).toBe(2);
  });
  it('releases held beds', () => expect(toggleHold(room({ heldBeds: 1 }), 1)).toBe(0));
  it('never frees a bed with a patient in it', () =>
    expect(() => toggleHold(room({}, [occupant()]), 0)).toThrow('Discharge them'));
});

describe('createRoom', () => {
  const input = { roomNumber: ' 201 ', roomType: 'Suite', dailyRate: '2500', bedCapacity: '2' };
  it('creates an empty room', () =>
    expect(createRoom(input, [])).toMatchObject({ roomNumber: '201', dailyRate: 2500, bedCapacity: 2, heldBeds: 0 }));
  it('rejects duplicates and bad values', () => {
    expect(() => createRoom({ ...input, roomNumber: '101' }, [room()])).toThrow('already exists');
    expect(() => createRoom({ ...input, roomNumber: '' }, [])).toThrow('valid room');
    expect(() => createRoom({ ...input, dailyRate: '-1' }, [])).toThrow('Daily tariff');
  });
});

it('countOccupiedBeds adds up every room', () => {
  expect(countOccupiedBeds([room({}, [occupant()]), room({ bedCapacity: 4, heldBeds: 3 }), room()])).toBe(4);
  expect(countOccupiedBeds([])).toBe(0);
});
