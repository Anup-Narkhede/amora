import { describe, expect, it } from 'vitest';
import { can, formatSessionLabel, isPhysicianOrAdmin, resolveSession, withStaffPermissions } from '@/features/session/logic';
import { staff, user } from '../fixtures/records';

describe('resolveSession', () => {
  it('returns the session for this hospital', () => {
    const match = user({ hospitalId: 'b' });
    expect(resolveSession('b', null, user({ hospitalId: 'a' }), match)).toBe(match);
  });
  it('returns null when every session is for another hospital', () =>
    expect(resolveSession('c', user(), undefined)).toBeNull());
});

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

describe('withStaffPermissions', () => {
  it('uses the current staff permissions, not the sign-in copy', () => {
    const permissions = { rooms: { view: false } };
    expect(withStaffPermissions(user({ permissions: {} }), [staff({ permissions })]).permissions).toBe(permissions);
  });
  it('keeps the session when there is no match', () => {
    const session = user();
    expect(withStaffPermissions(session, [])).toBe(session);
  });
});

it('formatSessionLabel shows name and role', () => {
  expect(formatSessionLabel(user())).toBe('Anand (Therapist)');
  expect(formatSessionLabel(null)).toBe('User');
});
