import { describe, expect, it } from 'vitest';
import { can, formatSessionLabel, isPhysicianOrAdmin } from '@/features/session/logic';
import { user } from '../fixtures/records';

describe('isPhysicianOrAdmin', () => {
  it.each([
    [{ roleType: 'Doctor / Physician' }, true],
    [{ credentials: 'BAMS' }, true],
    [{ roleType: 'Facility Administrator' }, true],
    [{ roleType: 'Therapist', credentials: 'BAMS' }, false], // role wins over credentials
    [{}, false],
    [null, false],
  ])('%j → %s', (input, expected) => expect(isPhysicianOrAdmin(input)).toBe(expected));
});

describe('can', () => {
  const nurse = user({ permissions: { rooms: { view: true, edit: false }, reports: { view: false } } });
  it('lets doctors do everything', () =>
    expect(can(user({ roleType: 'Doctor', permissions: { rooms: { view: false } } }), 'rooms', 'view')).toBe(true));
  it('follows the permission', () => {
    expect(can(nurse, 'rooms', 'view')).toBe(true);
    expect(can(nurse, 'rooms', 'edit')).toBe(false);
    expect(can(nurse, 'reports', 'view')).toBe(false);
  });
  it('allows a missing permission unless a grant is required', () => {
    expect(can(nurse, 'ipd', 'edit')).toBe(true);
    expect(can(nurse, 'ipd', 'edit', { requireGrant: true })).toBe(false);
  });
  it('denies when signed out', () => expect(can(null, 'rooms', 'view')).toBe(false));
});

it('formatSessionLabel shows name and role', () => {
  expect(formatSessionLabel(user())).toBe('Anand (Therapist)');
  expect(formatSessionLabel(null)).toBe('User');
});
