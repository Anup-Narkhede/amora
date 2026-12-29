import type { License } from '../license/logic';

export type Area =
  | 'opd' | 'ipd' | 'treatments' | 'rooms' | 'billing' | 'reports' | 'inventory' | 'kitchen' | 'staff';

export interface Permission {
  view: boolean;
  edit: boolean;
}

export type Permissions = Partial<Record<Area, Partial<Permission>>>;

export interface SessionUser {
  id: string;
  staffName: string;
  roleType: string;
  credentials: string;
  permissions: Permissions;
}

export interface Session {
  user: SessionUser;
  hospitalId: string;
  license: License;
  /** Set after someone else chose the PIN. Nothing else works until it's changed. */
  mustChangePin: boolean;
}
