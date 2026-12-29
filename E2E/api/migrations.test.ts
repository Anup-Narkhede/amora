import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { afterAll, expect, it } from 'vitest';
import { prisma } from '@/lib/server/db';

afterAll(() => prisma.$disconnect());

/** Makes a database as it was before one change, fills it, applies the change, and checks the result. */
async function convert(change: string, fill: (db: PrismaClient) => Promise<void>, check: (db: PrismaClient) => Promise<void>) {
  const web = resolve('apps/web');
  const url = new URL(process.env.DATABASE_URL!);
  const name = `hms_conversion_${change}_${Date.now()}`;
  url.pathname = `/${name}`;
  const run = (folder: string) =>
    execFileSync(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'db', 'execute', '--url', url.href, '--file', `${web}/prisma/migrations/${folder}/migration.sql`], { cwd: web, stdio: 'pipe' });
  const folders = readdirSync(`${web}/prisma/migrations`).filter((item) => /^\d/.test(item)).sort();
  const target = folders.findIndex((item) => item.endsWith(change));
  await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  const db = new PrismaClient({ datasourceUrl: url.href });
  try {
    folders.slice(0, target).forEach(run);
    await db.$executeRaw`INSERT INTO "Hospital" (id, code, name, "updatedAt") VALUES ('h', 'CODE', 'H', now()), ('h2', 'CODE2', 'H2', now())`;
    await fill(db);
    run(folders[target]);
    await check(db);
  } finally {
    await db.$disconnect();
    await prisma.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
  }
}

it('existing bookings are converted without guessing', async () => {
  const rows: [slot: string, person: string, start: string, end: string, staffId: string | null][] = [
    ['10:00 AM - 10:30 AM', 'Anand', '10:00', '10:30', 's1'],
    ['11:00 AM - 12:15 PM', ' Anand ', '11:00', '12:15', 's1'],
    ['02:00 PM - 02:30 PM', 'Priya', '14:00', '14:30', null], // two people have this name
    ['12:00 AM - 12:30 AM', 'Rajesh', '00:00', '00:30', null], // works at another hospital
    ['4:00 pm-5:15 pm', 'Someone', '16:00', '17:15', null],
    ['10', 'Anand', '', '', 's1'], ['after lunch', 'Anand', '', '', 's1'], ['', 'Anand', '', '', 's1'],
    ['05:00 PM - 04:00 PM', 'Anand', '', '', 's1'], ['13:00 PM - 14:00 PM', 'Anand', '', '', 's1'], ['10:00 - 10:30', 'Anand', '', '', 's1'],
  ];
  await convert('appointment_times', async (old) => {
    for (const [id, hospital, staff] of [['s1', 'h', 'Anand'], ['s2', 'h', 'Priya'], ['s3', 'h', 'Priya'], ['s4', 'h2', 'Rajesh']]) {
      await old.$executeRaw`INSERT INTO "Staff" (id, "hospitalId", "staffName", "roleType", credentials, department, "pinHash", permissions, "updatedAt") VALUES (${id}, ${hospital}, ${staff}, '', '', '', '', '{}', now())`;
    }
    for (const [index, [slot, person]] of rows.entries()) {
      await old.$executeRaw`INSERT INTO "Appointment" (id, "hospitalId", "patientName", uhid, "appointmentType", date, "timeSlot", "therapistOrDoctor") VALUES (${String(index).padStart(2, '0')}, 'h', 'A', 'U', 'X (Therapy Room 1)', '2026-12-29', ${slot}, ${person})`;
    }
  }, async (old) => {
    const converted = await old.$queryRaw<Record<string, string | null>[]>`SELECT * FROM "Appointment" ORDER BY id`;
    expect(converted.map((row) => [row.timeSlot, row.therapistOrDoctor, row.startTime, row.endTime, row.staffId])).toEqual(rows);
    expect(converted.every((row) => row.appointmentType === 'X (Therapy Room 1)' && row.place === 'NONE')).toBe(true);
  });
}, 60_000);

it('existing meals keep their day in Indian time, and link to the meal times', async () => {
  await convert('menus', async (old) => {
    await old.$executeRaw`INSERT INTO "Patient" (id, "hospitalId", uhid, "fullName", gender, phone, "updatedAt") VALUES ('p', 'h', 'U', 'A', 'MALE', '1', now())`;
    await old.$executeRaw`INSERT INTO "Diet" (id, "hospitalId", "patientId", meal, directives, status, "createdAt") VALUES
      ('1', 'h', 'p', 'Lunch (Madhyahna Bhojana)', 'Soup', 'Delivered', '2026-12-28 19:00:00'),
      ('2', 'h', 'p', 'Snack', 'Fruit', 'Delivered', '2026-12-28 10:00:00')`;
  }, async (old) => {
    const meals = await old.$queryRaw<object[]>`SELECT directives, "servedOn"::text AS day, "mealTimeId" FROM "Diet" ORDER BY id`;
    expect(meals).toEqual([
      { directives: 'Soup', day: '2026-12-29', mealTimeId: 'meal-h-1' }, // 12:30 am in India
      { directives: 'Fruit', day: '2026-12-28', mealTimeId: null },
    ]);
    expect(await old.$queryRaw`SELECT count(*)::int AS times FROM "MealTime"`).toEqual([{ times: 8 }]);
  });
}, 60_000);
