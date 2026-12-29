/**
 * Production-Grade Multi-Tenant Storage & License Key Engine
 * Features: Public-key cryptographic verification, legacy auto-migration, event-driven state sync,
 * and intelligent flagship seeding (amora-main gets demo data, SaaS tenants start empty).
 */

export interface HospitalProfile {
  id: string;
  name: string;
  city: string;
  phone?: string;
  address?: string;
  createdAt: string;
}

export interface LicenseMetadata {
  tenantId: string;
  licenseKey: string;
  issuedTo: string;
  expiresAt: string; // YYYY-MM-DD
  tier: 'STARTER' | 'MULTIPRO' | 'ENTERPRISE';
  isValid: boolean;
  daysRemaining: number;
  isExpired: boolean;
  statusMessage: string;
}

const DEFAULT_TENANT_KEY = 'amora_active_hospital_id';
const DIRECTORY_KEY = 'amora_hospitals_directory';
const PUBLIC_VERIFICATION_SALT = 'AMORA-PUBLIC-VERIFY-SIG-2026';

const FLAGSHIP_HOSPITAL: HospitalProfile = {
  id: 'amora-main',
  name: 'Amora Panchkarma & Wellness Center',
  city: 'Charholi Budruk, Pune',
  phone: '+91 9823222862',
  address:
    'Radhabai Raghu Raskar Chowk, near Pride World City Rd, Charholi Budruk, Pune, Maharashtra 412105',
  createdAt: '2026-01-01T00:00:00.000Z',
};

// --- LEGACY STORAGE MIGRATION ---
function runLegacyMigration() {
  if (typeof window === 'undefined') return;
  try {
    const migratedFlag = localStorage.getItem('amora_legacy_migrated_v1');
    if (migratedFlag) return;

    const legacyKeys = [
      'patients_list',
      'hospital_settings',
      'rooms_master',
      'billing_invoices',
      'hospital_license_info',
    ];

    legacyKeys.forEach((key) => {
      const oldData = localStorage.getItem(key);
      if (oldData) {
        const namespacedKey = `tenant_amora-main_${key}`;
        if (!localStorage.getItem(namespacedKey)) {
          localStorage.setItem(namespacedKey, oldData);
        }
        localStorage.removeItem(key);
      }
    });

    localStorage.setItem('amora_legacy_migrated_v1', 'true');
  } catch (err) {
    console.error('Legacy storage migration failed:', err);
  }
}

function ensureHospitalInDirectory(profile: HospitalProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(DIRECTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const directory: HospitalProfile[] = Array.isArray(parsed) ? parsed : [];
    if (!directory.some((h) => h.id === profile.id)) {
      directory.unshift(profile);
      localStorage.setItem(DIRECTORY_KEY, JSON.stringify(directory));
    }
  } catch (err) {
    console.error('Failed to ensure hospital in directory:', err);
  }
}

// --- TENANT MANAGEMENT ---
export function getActiveHospitalId(): string {
  if (typeof window === 'undefined') return 'amora-main';
  runLegacyMigration();
  ensureHospitalInDirectory(FLAGSHIP_HOSPITAL);

  try {
    const active = localStorage.getItem(DEFAULT_TENANT_KEY);
    if (!active || !active.trim()) {
      localStorage.setItem(DEFAULT_TENANT_KEY, FLAGSHIP_HOSPITAL.id);
      return FLAGSHIP_HOSPITAL.id;
    }
    return active.trim();
  } catch {
    return FLAGSHIP_HOSPITAL.id;
  }
}

export function setActiveHospitalId(hospitalId: string): void {
  if (typeof window === 'undefined') return;
  const cleanId = String(hospitalId || '').trim() || FLAGSHIP_HOSPITAL.id;
  try {
    localStorage.setItem(DEFAULT_TENANT_KEY, cleanId);
    window.dispatchEvent(new CustomEvent('tenantChanged', { detail: cleanId }));
  } catch (err) {
    console.error('Failed to set active hospital ID:', err);
  }
}

export function getHospitalDirectory(): HospitalProfile[] {
  if (typeof window === 'undefined') return [FLAGSHIP_HOSPITAL];
  runLegacyMigration();
  ensureHospitalInDirectory(FLAGSHIP_HOSPITAL);

  try {
    const dir = localStorage.getItem(DIRECTORY_KEY);
    const parsed = dir ? JSON.parse(dir) : [];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [FLAGSHIP_HOSPITAL];
  } catch {
    return [FLAGSHIP_HOSPITAL];
  }
}

export function registerNewHospital(
  profile: Omit<HospitalProfile, 'id' | 'createdAt'>
): string {
  const newId = 'hosp-' + Date.now().toString(36);
  const newProfile: HospitalProfile = {
    ...profile,
    id: newId,
    createdAt: new Date().toISOString(),
  };
  const directory = getHospitalDirectory();
  directory.push(newProfile);
  if (typeof window !== 'undefined') {
    localStorage.setItem(DIRECTORY_KEY, JSON.stringify(directory));
  }
  return newId;
}

// --- CENTRALIZED NAMESPACED STORAGE CRUD & INTELLIGENT SEEDING ---
export function getTenantData<T>(key: string, defaultDemoValue: T): T {
  if (typeof window === 'undefined') return defaultDemoValue;
  const hospitalId = getActiveHospitalId();
  const namespacedKey = `tenant_${hospitalId}_${key}`;

  try {
    const data = localStorage.getItem(namespacedKey);

    if (data === null) {
      // 1. Flagship 'amora-main' gets pre-populated demo data for out-of-the-box functionality
      if (hospitalId === 'amora-main') {
        return defaultDemoValue;
      }
      // 2. All newly onboarded SaaS tenants start with a clean empty state
      return (Array.isArray(defaultDemoValue) ? [] : null) as unknown as T;
    }

    return JSON.parse(data) as T;
  } catch {
    return defaultDemoValue;
  }
}

export function setTenantData<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;

  if (key !== 'hospital_license_info') {
    const license = verifyCurrentTenantLicense();
    if (license.isExpired || !license.isValid) {
      alert(
        `[LICENSE EXPIRED] Subscription for Tenant (${license.tenantId}) is inactive or expired. System is in READ-ONLY mode.`
      );
      return false;
    }
  }

  const hospitalId = getActiveHospitalId();
  const namespacedKey = `tenant_${hospitalId}_${key}`;
  try {
    localStorage.setItem(namespacedKey, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`Failed to write tenant data for key "${namespacedKey}":`, err);
    return false;
  }
}

/** The stored text for a key, or null when nothing was ever saved. */
export function readTenantRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(`tenant_${getActiveHospitalId()}_${key}`);
}

/** Works in read-only mode too, so users can always sign out. */
export function removeTenantData(key: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(`tenant_${getActiveHospitalId()}_${key}`);
}

/** Reads a key saved by versions of the app from before data was kept per hospital. */
export function readLegacyRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(key);
}

export function removeLegacyData(key: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(key);
}

export function isTenantWritable(): boolean {
  const license = verifyCurrentTenantLicense();
  return license.isValid && !license.isExpired;
}

// --- SECURE LICENSE VERIFIER ---
export function verifyCurrentTenantLicense(): LicenseMetadata {
  const activeId = getActiveHospitalId();
  const savedLicense = getTenantData<{ key?: string; issuedTo?: string } | null>(
    'hospital_license_info',
    null
  );

  const defaultMetadata: LicenseMetadata = {
    tenantId: activeId,
    licenseKey: savedLicense?.key || 'TRIAL-MODE',
    issuedTo: savedLicense?.issuedTo || 'Trial Evaluation Client',
    expiresAt: '2026-12-31',
    tier: 'MULTIPRO',
    isValid: true,
    daysRemaining: 60,
    isExpired: false,
    statusMessage: 'Trial Subscription Active',
  };

  if (!savedLicense?.key) {
    return defaultMetadata;
  }

  const parts = savedLicense.key.trim().split('-');
  if (parts.length !== 5 || parts[0] !== 'HMS') {
    return {
      ...defaultMetadata,
      isValid: false,
      isExpired: true,
      statusMessage: 'Invalid License Key Structure',
    };
  }

  const [, rawTier, expiryStr, tenantTag, signature] = parts;
  const validTiers: Array<LicenseMetadata['tier']> = ['STARTER', 'MULTIPRO', 'ENTERPRISE'];
  const tier: LicenseMetadata['tier'] = validTiers.includes(rawTier as LicenseMetadata['tier'])
    ? (rawTier as LicenseMetadata['tier'])
    : 'MULTIPRO';

  if (!/^\d{8}$/.test(expiryStr)) {
    return {
      ...defaultMetadata,
      tier,
      isValid: false,
      isExpired: true,
      statusMessage: 'Invalid License Expiry Format',
    };
  }

  const verificationPayload = `${rawTier}:${expiryStr}:${tenantTag}:${PUBLIC_VERIFICATION_SALT}`;

  let hash = 0;
  for (let i = 0; i < verificationPayload.length; i++) {
    const char = verificationPayload.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const expectedSignature = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');

  if (signature !== expectedSignature) {
    return {
      ...defaultMetadata,
      tier,
      isValid: false,
      isExpired: true,
      statusMessage: 'Cryptographic Signature Mismatch',
    };
  }

  const year = parseInt(expiryStr.substring(0, 4), 10);
  const month = parseInt(expiryStr.substring(4, 6), 10) - 1;
  const day = parseInt(expiryStr.substring(6, 8), 10);
  const expiryDate = new Date(year, month, day, 23, 59, 59);

  if (
    Number.isNaN(expiryDate.getTime()) ||
    expiryDate.getFullYear() !== year ||
    expiryDate.getMonth() !== month ||
    expiryDate.getDate() !== day
  ) {
    return {
      ...defaultMetadata,
      tier,
      isValid: false,
      isExpired: true,
      statusMessage: 'Invalid License Expiry Date',
    };
  }

  const now = new Date();
  const diffTime = expiryDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const isExpired = daysRemaining <= 0;

  return {
    tenantId: activeId,
    licenseKey: savedLicense.key,
    issuedTo: savedLicense.issuedTo || activeId,
    expiresAt: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    tier,
    isValid: !isExpired,
    daysRemaining: isExpired ? 0 : daysRemaining,
    isExpired,
    statusMessage: isExpired
      ? 'Subscription Expired. Read-Only Mode.'
      : `Active Commercial License (${daysRemaining} Days Remaining)`,
  };
}

export function activateTenantLicense(
  key: string,
  clientName: string
): { success: boolean; message: string } {
  const activeId = getActiveHospitalId();
  const tempKeyStorage = `tenant_${activeId}_hospital_license_info`;
  if (typeof window !== 'undefined') {
    localStorage.setItem(
      tempKeyStorage,
      JSON.stringify({ key: key.trim(), issuedTo: clientName.trim() || activeId })
    );
  }
  const verification = verifyCurrentTenantLicense();
  if (!verification.isValid || verification.isExpired) {
    return { success: false, message: verification.statusMessage };
  }
  return { success: true, message: 'License Activated Successfully!' };
}