import { LEGACY_KEYS, KEYS } from '@/lib/storageKeys';
import { createDocument } from '@/lib/store';
import {
  getActiveHospitalId,
  readLegacyRaw,
  removeLegacyData,
  removeTenantData,
} from '@/services/tenantStorage';
import { staffStore } from '../staff/store';
import type { Staff } from '../staff/types';
import { resolveSession, withStaffPermissions } from './logic';
import type { SessionUser } from './types';

const document = createDocument<SessionUser>(KEYS.session);

function readLegacySession(): SessionUser | null {
  try {
    return JSON.parse(readLegacyRaw(LEGACY_KEYS.session) ?? 'null');
  } catch {
    return null;
  }
}

export const sessionStore = {
  /** The signed-in user for the active hospital, with current permissions. */
  async get(): Promise<SessionUser | null> {
    const session = resolveSession(getActiveHospitalId(), await document.get(), readLegacySession());
    return session && withStaffPermissions(session, await staffStore.list());
  },

  async signIn(staff: Staff): Promise<void> {
    await document.set({
      id: staff.id,
      name: staff.staffName,
      staffName: staff.staffName,
      role: staff.roleType,
      roleType: staff.roleType,
      credentials: staff.credentials || staff.department,
      permissions: staff.permissions,
      hospitalId: getActiveHospitalId(),
      loginTime: new Date().toISOString(),
    });
    removeLegacyData(LEGACY_KEYS.session);
  },

  async signOut(): Promise<void> {
    removeTenantData(KEYS.session);
    removeLegacyData(LEGACY_KEYS.session);
  },
};
