import type { PrismaClient } from '@prisma/client';
import { createStaff } from '@/features/staff/logic';
import { newHospitalCode } from '@/features/hospitals/server';
import { addDefaultMealTimes, listMealTimes } from '@/features/menus/server';
import { insertStaff } from '@/features/staff/server';
import * as demo from '@/lib/demoData';
import { newId } from '@/lib/ids';
import { toDbDate } from './db';

/** Creates a hospital filled with demo data. Never for real use: everyone's PIN is the well-known demo one. */
export async function createDemoHospital(prisma: PrismaClient, id: string, name = demo.DEMO_SETTINGS.hospitalName) {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data must not be added to a live system.');
  // Lists are shown newest first, so add rows oldest first with distinct times.
  const start = Date.now();
  const rows = <T>(prefix: string, items: T[]) =>
    items.map((item, index) => ({
      ...item,
      id: newId(prefix),
      hospitalId: id,
      createdAt: new Date(start - index * 1000),
    }));
  const { hospitalName: _, ...settings } = demo.DEMO_SETTINGS;

  await prisma.$transaction(async (db) => {
    await db.hospital.create({ data: { id, code: newHospitalCode(), name, city: 'Charholi Budruk, Pune', ...settings } });
    for (const staff of demo.DEMO_STAFF) await insertStaff(db, id, createStaff(staff), { pin: demo.DEMO_PIN, mustChangePin: false });
    await db.patient.createMany({ data: rows('pat', demo.DEMO_PATIENTS) });
    await db.room.createMany({ data: rows('rm', demo.DEMO_ROOMS) });
    await db.treatment.createMany({ data: rows('treat', demo.DEMO_TREATMENTS) });
    await db.therapyRoom.createMany({ data: rows('thr', demo.DEMO_THERAPY_ROOMS) });
    await addDefaultMealTimes(db, id);
    const times = await listMealTimes(db, id);
    await db.dish.createMany({ data: rows('dish', demo.DEMO_DISHES).map(({ meals, ...dish }) => ({ ...dish, mealTimeIds: meals.map((index) => times[index].id) })) });
    await db.inventoryItem.createMany({
      data: rows('med', demo.DEMO_INVENTORY).map((item) => ({ ...item, expiryDate: toDbDate(item.expiryDate) })),
    });
    for (const { items = [], serviceName: _name, date, ...invoice } of rows('inv', demo.DEMO_INVOICES)) {
      await db.invoice.create({
        data: {
          ...invoice,
          date: toDbDate(date),
          items: { create: items.map((item, position) => ({ ...item, position })) },
        },
      });
    }
  });
}
