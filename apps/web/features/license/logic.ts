export type LicenseTier = 'STARTER' | 'MULTIPRO' | 'ENTERPRISE';
export const LICENSE_TIERS: LicenseTier[] = ['STARTER', 'MULTIPRO', 'ENTERPRISE'];

export interface License {
  /** False when this installation doesn't sell licenses, so everything simply works. */
  isRequired: boolean;
  isValid: boolean;
  statusMessage: string;
}
