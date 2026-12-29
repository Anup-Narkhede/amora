import { DEMO_SETTINGS } from '@/lib/demoData';
import { KEYS, LEGACY_KEYS } from '@/lib/storageKeys';
import { createDocument } from '@/lib/store';
import { getActiveHospitalId, getHospitalDirectory } from '@/services/tenantStorage';
import { cleanSettings, EMPTY_SETTINGS, resolveFacility, type Facility, type HospitalSettings } from './logic';

export const SETTINGS_CHANGED = 'settingsChanged';

const document = createDocument<HospitalSettings>(KEYS.settings, {
  seed: DEMO_SETTINGS,
  legacyKeys: [LEGACY_KEYS.settings],
});

export const settingsStore = {
  async get(): Promise<HospitalSettings> {
    return { ...EMPTY_SETTINGS, ...(await document.get()) };
  },
  async save(input: HospitalSettings): Promise<void> {
    await document.set({ ...(await document.get()), ...cleanSettings(input) });
    window.dispatchEvent(new Event(SETTINGS_CHANGED));
  },
};

export async function loadFacility(): Promise<Facility> {
  const hospitalId = getActiveHospitalId();
  const profile = getHospitalDirectory().find((hospital) => hospital.id === hospitalId);
  return resolveFacility(hospitalId, await document.get(), profile);
}
