import type { Staff } from '../staff/types';
import type { Area, Permission, SessionUser } from './types';

/** The first session that belongs to the given hospital. */
export function resolveSession(
  hospitalId: string,
  ...candidates: (SessionUser | null | undefined)[]
): SessionUser | null {
  return candidates.find((session) => session?.hospitalId === hospitalId) ?? null;
}

export function displayName(user: Pick<SessionUser, 'name' | 'staffName'> | null, fallback = 'User'): string {
  return String(user?.name || user?.staffName || '').trim() || fallback;
}

export function isPhysicianOrAdmin(user: Partial<SessionUser> | null | undefined): boolean {
  const role = String(user?.roleType || user?.credentials || user?.role || '').toLowerCase();
  return ['doctor', 'physician', 'bams', 'admin'].some((word) => role.includes(word));
}

/**
 * Whether the user may view or edit an area. Doctors and admins always may. For everyone else a
 * missing permission allows access, unless `requireGrant` asks for an explicit one.
 */
export function can(
  user: Partial<SessionUser> | null | undefined,
  area: Area,
  action: keyof Permission,
  { requireGrant = false } = {}
): boolean {
  if (!user) return false;
  if (isPhysicianOrAdmin(user)) return true;
  const granted = user.permissions?.[area]?.[action];
  return requireGrant ? granted === true : granted !== false;
}

/** Permissions are managed on the staff record, so it overrides the copy made at sign-in. */
export function withStaffPermissions(session: SessionUser, staff: Staff[]): SessionUser {
  const match =
    staff.find((member) => member.id === session.id) ??
    staff.find((member) => member.staffName === (session.staffName || session.name));
  return match?.permissions ? { ...session, permissions: match.permissions } : session;
}

export function formatSessionLabel(user: SessionUser | null): string {
  const name = displayName(user);
  if (!user) return name;
  const role = String(user.roleType || user.credentials || user.role || 'Staff').trim();
  return !role || role.toLowerCase() === name.toLowerCase() ? name : `${name} (${role})`;
}
