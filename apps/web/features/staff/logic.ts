import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Area, Permission } from '../session/types';
import type { Staff } from './types';

export const DEFAULT_PIN = '1234';

export const DEFAULT_PERMISSIONS: Record<Area, Permission> = {
  opd: { view: true, edit: true },
  ipd: { view: true, edit: true },
  treatments: { view: true, edit: false },
  rooms: { view: true, edit: false },
  billing: { view: true, edit: false },
  reports: { view: false, edit: false },
  inventory: { view: true, edit: false },
  kitchen: { view: true, edit: true },
  staff: { view: false, edit: false },
};

const FALLBACK_THERAPISTS = ['Anand — Therapist (Therapy & Massage Unit)', 'Priya Sharma — Nursing Staff'];

export type StaffInput = Pick<Staff, 'staffName' | 'roleType' | 'credentials'> &
  Partial<Pick<Staff, 'department' | 'phone'>>;

export function createStaff(input: StaffInput): Staff {
  const staffName = input.staffName.trim();
  const credentials = input.credentials.trim();
  if (!staffName || !credentials) {
    throw new AppError('Full name and credentials / registration number are required.');
  }
  return {
    id: newId('staff'),
    staffName,
    roleType: input.roleType,
    credentials,
    department: input.department?.trim() || input.roleType,
    phone: input.phone?.trim() ?? '',
    status: 'Active',
  };
}

/** The sign-in used to set up a hospital that has no staff yet. */
export function bootstrapAdmin(facilityLabel: string): Staff {
  return {
    id: 'facility-admin-setup',
    staffName: 'Hospital Facility Admin',
    roleType: 'Facility Administrator',
    credentials: `Initial Portal Setup • ${facilityLabel}`,
    department: 'Administration',
    pin: DEFAULT_PIN,
    isBootstrapAdmin: true,
  };
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export function pinMatches(staff: Staff, pin: string): boolean {
  return pin.trim() === (String(staff.pin ?? '').trim() || DEFAULT_PIN);
}

/** Turning edit on also turns view on. */
export function togglePermission(staff: Staff, area: Area, action: keyof Permission): Staff {
  const current = { ...DEFAULT_PERMISSIONS[area], ...staff.permissions?.[area] };
  const next = { ...current, [action]: !current[action] };
  if (action === 'edit' && next.edit) next.view = true;
  return { ...staff, permissions: { ...DEFAULT_PERMISSIONS, ...staff.permissions, [area]: next } };
}

export function formatStaffLabel(staff: Partial<Staff>): string {
  const name = String(staff.staffName || 'Staff').trim();
  const role = String(staff.roleType || 'Staff').trim();
  const detail = String(staff.credentials || staff.department || '').trim();
  if (!detail) return `${name} — ${role}`;
  if (detail.toLowerCase().startsWith(name.toLowerCase())) return `${detail} — ${role}`;
  return `${name} — ${role} (${detail})`;
}

export function therapistOptions(staff: Staff[]): string[] {
  const options = staff
    .filter((member) => {
      const role = String(member.roleType || member.department || member.credentials || '').toLowerCase();
      return ['therapist', 'nurs', 'panchakarma', 'staff'].some((word) => role.includes(word));
    })
    .map((member) => `${member.staffName || 'Staff'} — ${member.roleType || member.department || 'Clinical Staff'}`);
  return options.length > 0 ? options : FALLBACK_THERAPISTS;
}

/** Joins a doctor's name and credentials without repeating the name. */
export function formatPhysicianDisplay(
  name?: string,
  credentials?: string,
  fallback = 'Attending Physician'
): string {
  let cleanName = (name || '').trim();
  let cleanCreds = (credentials || '').trim();

  // "Dr. X (Dr. X (BAMS))" → "Dr. X (BAMS)"
  const nested = cleanName.match(/^([^(]+?)\s*\(\s*\1(?!\w)(.*)$/i);
  if (nested) {
    const rest = nested[2].replace(/^[\s(]+|[\s)]+$/g, '');
    cleanName = rest ? `${nested[1].trim()} (${rest})` : nested[1].trim();
  }

  if (!cleanName) return cleanCreds || fallback;
  if (!cleanCreds) return cleanName;
  if (cleanCreds.toLowerCase().startsWith(cleanName.toLowerCase())) return cleanCreds;

  cleanCreds = cleanCreds.replace(/^\((.*)\)$/, '$1').trim();
  return cleanCreds ? `${cleanName} (${cleanCreds})` : cleanName;
}
