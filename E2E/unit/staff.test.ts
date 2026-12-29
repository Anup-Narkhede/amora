import { describe, expect, it } from 'vitest';
import {
  createStaff, formatPhysicianDisplay, formatStaffLabel, isValidPinFormat, pinMatches, therapistOptions, togglePermission,
} from '@/features/staff/logic';
import { staff } from '../fixtures/records';

describe('formatStaffLabel', () => {
  it.each([
    [{ staffName: 'Anand', roleType: 'Therapist', credentials: 'GNM' }, 'Anand — Therapist (GNM)'],
    [{ staffName: 'Dr. V', roleType: 'Doctor', credentials: 'Dr. V (BAMS)' }, 'Dr. V (BAMS) — Doctor'],
    [{ staffName: 'Anand', roleType: 'Therapist' }, 'Anand — Therapist'],
    [{}, 'Staff — Staff'],
  ])('%j → %s', (input, expected) => expect(formatStaffLabel(input)).toBe(expected));
});

describe('formatPhysicianDisplay', () => {
  it.each([
    ['Dr. V', 'BAMS', 'Dr. V (BAMS)'],
    ['Dr. V', '(BAMS)', 'Dr. V (BAMS)'],
    ['Dr. V', 'Dr. V (BAMS)', 'Dr. V (BAMS)'],
    ['Dr. V (Dr. V (BAMS))', '', 'Dr. V (BAMS)'],
    ['', 'BAMS', 'BAMS'],
    ['Dr. V', undefined, 'Dr. V'],
    [undefined, undefined, 'Attending Physician'],
  ])('(%j, %j) → %s', (name, credentials, expected) =>
    expect(formatPhysicianDisplay(name, credentials)).toBe(expected)
  );
});

describe('PINs', () => {
  it.each([['1234', true], ['123456', true], ['123', false], ['1234567', false], ['12a4', false], ['', false]])(
    'isValidPinFormat(%j) → %s', (pin, expected) => expect(isValidPinFormat(pin)).toBe(expected));
  it('checks the saved PIN, or the default when none is set', () => {
    expect(pinMatches(staff({ pin: '4321' }), '4321')).toBe(true);
    expect(pinMatches(staff({ pin: '4321' }), '1234')).toBe(false);
    expect(pinMatches(staff(), '1234')).toBe(true);
  });
});

describe('togglePermission', () => {
  it('turning edit on also turns view on', () =>
    expect(togglePermission(staff(), 'reports', 'edit').permissions?.reports).toEqual({ view: true, edit: true }));
  it('leaves other areas and the input alone', () => {
    const member = staff();
    expect(togglePermission(member, 'rooms', 'view').permissions?.billing).toEqual({ view: true, edit: false });
    expect(member.permissions).toBeUndefined();
  });
});

it('createStaff requires a name and credentials', () => {
  const input = { staffName: ' Asha ', roleType: 'Therapist', credentials: 'GNM' };
  expect(createStaff(input)).toMatchObject({ staffName: 'Asha', department: 'Therapist', status: 'Active' });
  expect(() => createStaff({ ...input, credentials: ' ' })).toThrow('required');
});

it('therapistOptions lists therapists and nurses, with a fallback', () => {
  expect(therapistOptions([staff(), staff({ staffName: 'Dr. V', roleType: 'Doctor' }), staff({ staffName: 'Priya', roleType: 'Nursing Staff' })]))
    .toEqual(['Anand — Therapist', 'Priya — Nursing Staff']);
  expect(therapistOptions([])).toHaveLength(2);
});
