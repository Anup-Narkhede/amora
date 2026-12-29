import { toIsoDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  stockQuantity: number;
  unit: string;
  unitPrice: number;
  reorderLevel: number;
  batchNumber: string;
  expiryDate: string;
}

export function newBatchCode(): string {
  return `BATCH-${Math.floor(1000 + Math.random() * 9000)}`;
}

/** One year from today. */
export function defaultExpiryDate(now: Date = new Date()): string {
  return toIsoDate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
}

function nonNegative(value: string, label: string): number {
  const number = Number(value);
  if (!value.trim() || !Number.isFinite(number) || number < 0) {
    throw new AppError(`${label} must be 0 or a positive number.`);
  }
  return number;
}

export interface InventoryInput {
  name: string;
  category: string;
  unit: string;
  stockQuantity: string;
  unitPrice: string;
  reorderLevel: string;
  batchNumber: string;
  expiryDate: string;
}

export function createInventoryItem(
  input: InventoryInput,
  existing: Pick<InventoryItem, 'name' | 'batchNumber'>[]
): InventoryItem {
  const name = input.name.trim();
  if (!name) throw new AppError('Please enter a valid medicine or formulation name.');
  const batchNumber = input.batchNumber.trim() || newBatchCode();
  const item: InventoryItem = {
    id: newId('med'),
    name,
    category: input.category,
    unit: input.unit,
    stockQuantity: nonNegative(input.stockQuantity, 'Stock quantity'),
    unitPrice: nonNegative(input.unitPrice, 'Unit price'),
    reorderLevel: nonNegative(input.reorderLevel, 'Reorder alert level'),
    batchNumber,
    expiryDate: input.expiryDate || defaultExpiryDate(),
  };
  const same = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (existing.some((other) => same(other.name, name) && same(other.batchNumber, batchNumber))) {
    throw new AppError('A formulation with this name and batch number already exists in stock.');
  }
  return item;
}

/** Stock never goes below zero. */
export function adjustStock(item: InventoryItem, delta: number): InventoryItem {
  return { ...item, stockQuantity: Math.max(0, item.stockQuantity + delta) };
}
