import { apiCollection } from '@/lib/collection';
import type { InventoryInput, InventoryItem } from './logic';

export const inventoryStore = apiCollection<InventoryItem, InventoryInput, { delta: number }>('inventory');
