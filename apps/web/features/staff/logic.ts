import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Area, Permission } from '../session/types';
import type { Staff } from './types';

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
export type NewStaff = StaffInput & { pin: string };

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
    permissions: DEFAULT_PERMISSIONS,
    isSetupAdmin: false,
    isLocked: false,
  };
}

/** The first sign-in of a new hospital, used to add the real staff. */
export function setupAdmin(hospitalName: string): Staff {
  return {
    id: newId('staff'),
    staffName: 'Hospital Facility Admin',
    roleType: 'Facility Administrator',
    credentials: `Initial Portal Setup • ${hospitalName}`,
    department: 'Administration',
    phone: '',
    status: 'Active',
    permissions: DEFAULT_PERMISSIONS,
    isSetupAdmin: true,
    isLocked: false,
  };
}

/** Looks like a PIN at all. Older PINs may be shorter than new ones must be. */
export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,10}$/.test(pin.trim());
}

/** Why a new PIN isn't good enough, or null if it is. */
export function pinProblem(pin: string): string | null {
  const digits = pin.trim();
  if (!/^\d{6,10}$/.test(digits)) return 'Choose a PIN of 6 to 10 digits.';
  const steps = new Set([...digits].slice(1).map((digit, index) => Number(digit) - Number(digits[index])));
  if (steps.size === 1 && [0, 1, -1].includes([...steps][0])) return 'That PIN is too easy to guess. Avoid repeats and runs such as 123456.';
  if (/^(\d{1,3})\1+$/.test(digits)) return 'That PIN is too easy to guess. Avoid repeating the same digits.';
  return null;
}

/** Turning edit on also turns view on. */
export function togglePermission(staff: Staff, area: Area, action: keyof Permission): Staff {
  const current = { ...DEFAULT_PERMISSIONS[area], ...staff.permissions?.[area] };
  const next = { ...current, [action]: !current[action] };
  if (action === 'edit' && next.edit) next.view = true;
  return { ...staff, permissions: { ...DEFAULT_PERMISSIONS, ...staff.permissions, [area]: next } };
}

/** For the sign-in list, which people see before signing in: no registration numbers. */
export const signInLabel = (staff: Pick<Staff, 'staffName' | 'roleType'>) => `${staff.staffName} (${staff.roleType})`;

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
