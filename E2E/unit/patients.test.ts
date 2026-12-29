import { describe, expect, it } from 'vitest';
import {
  admittedStatus, calculateAge, careStatusText, createPatient, isHospitalized, isPendingSettlement, searchPatients, shortStatus,
} from '@/features/patients/logic';
import { patient } from '../fixtures/records';

const NOW = new Date(2026, 11, 29);

describe('isPendingSettlement (B4)', () => {
  it.each([
    ['Discharged (Pending Bill Settlement)', true],
    ['Discharged', true],
    ['Discharged (Bill Settled)', false],
    ['OPD Outpatient', false],
    ['IPD Hospitalized (Room 101 (Suite))', false],
    [undefined, false],
  ])('%j → %s', (status, expected) => expect(isPendingSettlement(status)).toBe(expected));
});

it('an admitted status counts as hospitalized', () => {
  expect(isHospitalized(admittedStatus({ roomNumber: '101', roomType: 'Suite' }))).toBe(true);
  expect(isHospitalized('OPD Outpatient')).toBe(false);
});

describe('calculateAge', () => {
  it.each([
    ['2000-12-29', 26], // birthday today
    ['2000-12-30', 25], // birthday tomorrow
    ['2026-12-01', 0],
    ['2027-01-01', null],
    ['', null],
    ['nonsense', null],
  ])('%j → %j', (dob, expected) => expect(calculateAge(dob, NOW)).toBe(expected));
});

describe('createPatient', () => {
  const input = { fullName: '  Asha   Rao ', phone: ' 98 ', gender: 'female', dob: '2000-01-01' };
  it('cleans the input and assigns the next UHID', () => {
    expect(createPatient(input, [patient({ uhid: 'UHID-2026-0007' })], NOW)).toMatchObject({
      fullName: 'Asha Rao', phone: '98', gender: 'FEMALE', age: 26, uhid: 'UHID-2026-0008', careStatus: 'OPD Outpatient',
    });
  });
  it('requires a name and phone', () => {
    expect(() => createPatient({ ...input, fullName: ' ' }, [], NOW)).toThrow('required');
    expect(() => createPatient({ ...input, phone: '' }, [], NOW)).toThrow('required');
  });
});

describe('searchPatients (B6)', () => {
  const list = [patient(), patient({ id: '2', fullName: 'Ekta Tyagi', uhid: 'UHID-2026-0002', phone: '555' })];
  it.each([
    ['ramesh', 1],
    ['0002', 1],
    ['555', 1],
    ['uhid', 2],
    ['  ', 2],
    ['nobody', 0],
  ])('%j finds %d', (query, count) => expect(searchPatients(list, query)).toHaveLength(count));
});

it('careStatusText names the room, and settled stays settled', () => {
  expect(careStatusText('ADMITTED', { roomNumber: '101', roomType: 'Suite' })).toBe('IPD Hospitalized (Room 101 (Suite))');
  expect(isPendingSettlement(careStatusText('PENDING_SETTLEMENT'))).toBe(true);
  expect(isPendingSettlement(careStatusText('SETTLED'))).toBe(false);
  expect(careStatusText('OUTPATIENT')).toBe('OPD Outpatient');
});

it.each([
  ['IPD Hospitalized (Room 103 (Private Recovery Room))', 'In Room 103'],
  ['IPD Hospitalized (Room Bed 5 (Suite))', 'In Room Bed 5'],
  ['IPD Hospitalized', 'Admitted'],
  ['Discharged (Pending Bill Settlement)', 'Discharged, bill due'],
  ['Discharged (Bill Settled)', 'Discharged'],
  ['OPD Outpatient', 'Outpatient'],
])('shortStatus(%j) → %s', (status, expected) => expect(shortStatus(status)).toBe(expected));
