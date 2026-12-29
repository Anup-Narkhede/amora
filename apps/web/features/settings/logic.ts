import type { HospitalProfile } from '@/services/tenantStorage';
import { AppError } from '@/lib/errors';

export interface HospitalSettings {
  hospitalName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  registrationNo: string;
  gstin: string;
  primaryPhysician: string;
  logoBase64?: string;
}

export const EMPTY_SETTINGS: HospitalSettings = {
  hospitalName: '',
  tagline: '',
  address: '',
  phone: '',
  email: '',
  registrationNo: '',
  gstin: '',
  primaryPhysician: '',
};

export function cleanSettings(input: HospitalSettings): HospitalSettings {
  const cleaned = Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  ) as unknown as HospitalSettings;
  if (!cleaned.hospitalName || !cleaned.phone || !cleaned.address) {
    throw new AppError('Hospital name, contact phone number, and clinic physical address are required.');
  }
  return cleaned;
}

export interface Facility extends HospitalSettings {
  city: string;
}

/** Display details for a hospital: its settings, then its directory entry, then its ID. */
export function resolveFacility(
  hospitalId: string,
  settings: Partial<HospitalSettings> | null,
  profile?: HospitalProfile
): Facility {
  return {
    ...EMPTY_SETTINGS,
    ...settings,
    hospitalName: settings?.hospitalName || profile?.name || `Hospital Facility (${hospitalId})`,
    tagline: settings?.tagline || 'Clinical Outpatient & Inpatient Care',
    address: settings?.address || profile?.address || '',
    phone: settings?.phone || profile?.phone || '',
    city: profile?.city ?? '',
  };
}
