import { DEMO_TREATMENTS } from '@/lib/demoData';
import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { Treatment } from './logic';

export const treatmentStore = createCollection<Treatment>(KEYS.treatments, { seed: DEMO_TREATMENTS });
