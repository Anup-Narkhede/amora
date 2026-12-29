import type { Permissions } from '../session/types';

export interface Staff {
  id: string;
  staffName: string;
  roleType: string;
  credentials: string;
  department: string;
  phone: string;
  status: string;
  permissions: Permissions;
  isSetupAdmin: boolean;
  /** Locked for a while after too many wrong PINs. */
  isLocked: boolean;
}

/** What the login page may show before anyone has signed in. */
export interface StaffLogin {
  id: string;
  label: string;
  isSetupAdmin: boolean;
}
