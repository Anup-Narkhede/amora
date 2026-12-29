import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { PanchakarmaSession } from './logic';

export const panchakarmaStore = createCollection<PanchakarmaSession>(KEYS.panchakarma);
