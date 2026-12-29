import { DEMO_INVENTORY } from '@/lib/demoData';
import { KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import type { InventoryItem } from './logic';

export const inventoryStore = createCollection<InventoryItem>(KEYS.inventory, { seed: DEMO_INVENTORY });
