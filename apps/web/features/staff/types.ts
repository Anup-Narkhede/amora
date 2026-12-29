import type { Permissions } from '../session/types';

export interface Staff {
  id: string;
  staffName: string;
  roleType: string;
  credentials: string;
  department: string;
  phone?: string;
  status?: string;
  pin?: string;
  permissions?: Permissions;
  isBootstrapAdmin?: boolean;
}
