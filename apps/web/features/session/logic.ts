import type { Area, Permission, SessionUser } from './types';

export function displayName(user: Pick<SessionUser, 'staffName'> | null | undefined, fallback = 'User'): string {
  return user?.staffName.trim() || fallback;
}

export function isPhysicianOrAdmin(user: Partial<SessionUser> | null | undefined): boolean {
  const role = String(user?.roleType || user?.credentials || '').toLowerCase();
  return ['doctor', 'physician', 'bams', 'admin'].some((word) => role.includes(word));
}

/** Whether the user may view or change an area. Doctors and admins always may; others need permission. */
export function can(user: Partial<SessionUser> | null | undefined, area: Area, action: keyof Permission): boolean {
  if (!user) return false;
  return isPhysicianOrAdmin(user) || user.permissions?.[area]?.[action] === true;
}

export function formatSessionLabel(user: SessionUser | null): string {
  const name = displayName(user);
  if (!user) return name;
  const role = (user.roleType || user.credentials || 'Staff').trim();
  return !role || role.toLowerCase() === name.toLowerCase() ? name : `${name} (${role})`;
}
