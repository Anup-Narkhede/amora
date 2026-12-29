import type { Area, Permission, SessionUser } from './types';

export function displayName(user: Pick<SessionUser, 'staffName'> | null | undefined, fallback = 'User'): string {
  return user?.staffName.trim() || fallback;
}

export function isPhysicianOrAdmin(user: Partial<SessionUser> | null | undefined): boolean {
  const role = String(user?.roleType || user?.credentials || '').toLowerCase();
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

export function formatSessionLabel(user: SessionUser | null): string {
  const name = displayName(user);
  if (!user) return name;
  const role = (user.roleType || user.credentials || 'Staff').trim();
  return !role || role.toLowerCase() === name.toLowerCase() ? name : `${name} (${role})`;
}
