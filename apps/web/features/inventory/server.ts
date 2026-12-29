import type { InventoryItem as InventoryRow } from '@prisma/client';
import { z } from 'zod';
import { notFound } from '@/lib/errors';
import { fromDbDate, newestFirst, toDbDate, type Db } from '@/lib/server/db';
import { isoDate, text } from '@/lib/server/fields';
import { adjustStock, createInventoryItem, type InventoryItem } from './logic';

const toItem = (row: InventoryRow): InventoryItem => ({
  id: row.id,
  name: row.name,
  category: row.category,
  stockQuantity: row.stockQuantity.toNumber(),
  unit: row.unit,
  unitPrice: row.unitPrice.toNumber(),
  reorderLevel: row.reorderLevel.toNumber(),
  batchNumber: row.batchNumber,
  expiryDate: fromDbDate(row.expiryDate),
});

export async function listInventory(db: Db, hospitalId: string): Promise<InventoryItem[]> {
  return (await db.inventoryItem.findMany({ where: { hospitalId }, ...newestFirst })).map(toItem);
}

export const inventoryInput = z.object({
  name: text,
  category: text,
  unit: text,
  stockQuantity: text,
  unitPrice: text,
  reorderLevel: text,
  batchNumber: text,
  expiryDate: z.union([isoDate, z.literal('')]),
});

export async function addInventoryItem(db: Db, hospitalId: string, input: z.infer<typeof inventoryInput>) {
  const existing = await db.inventoryItem.findMany({
    where: { hospitalId },
    select: { name: true, batchNumber: true },
  });
  const item = createInventoryItem(input, existing);
  return toItem(
    await db.inventoryItem.create({ data: { ...item, hospitalId, expiryDate: toDbDate(item.expiryDate) } })
  );
}

export const stockChange = z.object({ delta: z.number() });

export async function changeStock(db: Db, hospitalId: string, id: string, delta: number): Promise<InventoryItem> {
  const row = await db.inventoryItem.findFirst({ where: { id, hospitalId } });
  if (!row) throw notFound('The stock item');
  const { stockQuantity } = adjustStock(toItem(row), delta);
  return toItem(await db.inventoryItem.update({ where: { id }, data: { stockQuantity } }));
}
