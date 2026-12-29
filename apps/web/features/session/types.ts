export type Area =
  | 'opd' | 'ipd' | 'treatments' | 'rooms' | 'billing' | 'reports' | 'inventory' | 'kitchen' | 'staff';

export interface Permission {
  view: boolean;
  edit: boolean;
}

export type Permissions = Partial<Record<Area, Partial<Permission>>>;

export interface SessionUser {
  id: string;
  name?: string;
  staffName?: string;
  role?: string;
  roleType?: string;
  credentials?: string;
  hospitalId: string;
  permissions?: Permissions;
  loginTime?: string;
}
