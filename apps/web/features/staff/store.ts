import { DEMO_STAFF } from '@/lib/demoData';
import { KEYS, LEGACY_KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { Staff } from './types';

export const staffStore = createCollection<Staff>(KEYS.staff, {
  seed: DEMO_STAFF,
  legacyKeys: [LEGACY_KEYS.staff],
  normalize: (raw, index) => ({ ...raw, id: raw.id || `staff-old-${index}` }),
});
