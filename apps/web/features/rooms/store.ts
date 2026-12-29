import { DEMO_ROOMS } from '@/lib/demoData';
import { KEYS, LEGACY_KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import { normalizeRoom } from './logic';
import type { Room } from './types';

export const roomStore = createCollection<Room>(KEYS.rooms, {
  seed: DEMO_ROOMS,
  legacyKeys: LEGACY_KEYS.rooms,
  normalize: normalizeRoom,
});
