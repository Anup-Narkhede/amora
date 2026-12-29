export type LicenseTier = 'STARTER' | 'MULTIPRO' | 'ENTERPRISE';

export interface License {
  tier: LicenseTier;
  isValid: boolean;
  isExpired: boolean;
  statusMessage: string;
}

const TIERS: LicenseTier[] = ['STARTER', 'MULTIPRO', 'ENTERPRISE'];
const SIGNATURE_SALT = 'AMORA-PUBLIC-VERIFY-SIG-2026';

export function licenseSignature(tier: string, expiry: string, tag: string): string {
  let hash = 0;
  for (const char of `${tier}:${expiry}:${tag}:${SIGNATURE_SALT}`) {
    hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  }
  return Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
}

const invalid = (statusMessage: string): License => ({
  tier: 'MULTIPRO',
  isValid: false,
  isExpired: true,
  statusMessage,
});

/** Checks a key such as HMS-MULTIPRO-20271231-TAG-SIGNATURE. A hospital without a key is on trial. */
export function verifyLicense(key: string | null | undefined, now: Date = new Date()): License {
  if (!key?.trim()) {
    return { tier: 'MULTIPRO', isValid: true, isExpired: false, statusMessage: 'Trial Subscription Active' };
  }
  const [product, tier, expiry, tag, signature, ...extra] = key.trim().split('-');
  if (product !== 'HMS' || !signature || extra.length > 0) return invalid('Invalid License Key Structure');
  if (signature !== licenseSignature(tier, expiry, tag)) return invalid('License Signature Mismatch');

  const parts = /^(\d{4})(\d{2})(\d{2})$/.exec(expiry)?.slice(1).map(Number);
  const expiresAt = parts && new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59);
  if (!expiresAt || expiresAt.getMonth() !== parts[1] - 1) return invalid('Invalid License Expiry Date');

  const daysRemaining = Math.ceil((expiresAt.getTime() - now.getTime()) / 86_400_000);
  if (daysRemaining <= 0) return invalid('Subscription Expired. Read-Only Mode.');
  return {
    tier: TIERS.includes(tier as LicenseTier) ? (tier as LicenseTier) : 'MULTIPRO',
    isValid: true,
    isExpired: false,
    statusMessage: `Active Commercial License (${daysRemaining} Days Remaining)`,
  };
}
