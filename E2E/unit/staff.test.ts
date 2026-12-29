import { describe, expect, it } from 'vitest';
import {
  createStaff, formatPhysicianDisplay, isValidPinFormat, pinProblem, signInLabel, therapistOptions, togglePermission,
} from '@/features/staff/logic';
import { staff } from '../fixtures/records';

it('the sign-in list shows no registration numbers', () =>
  expect(signInLabel({ staffName: 'Dr. V', roleType: 'Doctor' })).toBe('Dr. V (Doctor)'));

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
  it.each([['1234', true], ['1234567890', true], ['123', false], ['12a4', false], ['', false]])(
    'isValidPinFormat(%j) → %s', (pin, expected) => expect(isValidPinFormat(pin)).toBe(expected));
  it.each(['483920', '19283746', ' 730184 '])('accepts %j as a new PIN', (pin) => expect(pinProblem(pin)).toBeNull());
  it.each(['12345', '1234', '123456', '654321', '000000', '777777', '121212', '123123', '12345678901', 'abcdef', ''])(
    'refuses %j as a new PIN', (pin) => expect(pinProblem(pin)).not.toBeNull());
});

describe('togglePermission', () => {
  it('turning edit on also turns view on', () =>
    expect(togglePermission(staff(), 'reports', 'edit').permissions?.reports).toEqual({ view: true, edit: true }));
  it('leaves other areas and the input alone', () => {
    const member = staff();
    expect(togglePermission(member, 'rooms', 'view').permissions?.billing).toEqual({ view: true, edit: false });
    expect(member.permissions).toEqual({});
  });
});

it('createStaff requires a name and credentials', () => {
  const input = { staffName: ' Asha ', roleType: 'Therapist', credentials: 'GNM' };
  expect(createStaff(input)).toMatchObject({ staffName: 'Asha', department: 'Therapist', status: 'Active', permissions: { reports: { view: false, edit: false } } });
  expect(() => createStaff({ ...input, credentials: ' ' })).toThrow('required');
});

it('therapistOptions lists therapists and nurses, with a fallback', () => {
  expect(therapistOptions([staff(), staff({ staffName: 'Dr. V', roleType: 'Doctor' }), staff({ staffName: 'Priya', roleType: 'Nursing Staff' })]))
    .toEqual(['Anand — Therapist', 'Priya — Nursing Staff']);
  expect(therapistOptions([])).toHaveLength(2);
});
