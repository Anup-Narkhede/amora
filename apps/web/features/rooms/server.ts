import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError, notFound } from '@/lib/errors';
import type { Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { createRoom, describeRoom, toggleHold } from './logic';
import type { Room } from './types';

const withOccupants = {
  admissions: { where: { dischargedAt: null }, orderBy: { admittedAt: 'asc' }, include: { patient: true } },
} as const satisfies Prisma.RoomInclude;

type RoomRow = Prisma.RoomGetPayload<{ include: typeof withOccupants }>;

const toRoom = (row: RoomRow): Room =>
  describeRoom(
    {
      id: row.id,
      roomNumber: row.roomNumber,
      roomType: row.roomType,
      category: row.category,
      dailyRate: row.dailyRate.toNumber(),
      bedCapacity: row.bedCapacity,
      heldBeds: row.heldBeds,
      holdNote: row.holdNote,
    },
    row.admissions.map(({ patient }) => ({
      patientName: patient.fullName,
      uhid: patient.uhid,
      gender: patient.gender,
    }))
  );

export async function listRooms(db: Db, hospitalId: string): Promise<Room[]> {
  const rows = await db.room.findMany({
    where: { hospitalId },
    include: withOccupants,
    orderBy: { roomNumber: 'asc' },
  });
  return rows.map(toRoom);
}

async function findRow(db: Db, hospitalId: string, id: string): Promise<RoomRow> {
  const row = await db.room.findFirst({ where: { id, hospitalId }, include: withOccupants });
  if (!row) throw notFound('The room');
  return row;
}

export async function getRoom(db: Db, hospitalId: string, id: string): Promise<Room> {
  return toRoom(await findRow(db, hospitalId, id));
}

export const roomInput = z.object({
  roomNumber: text,
  roomType: text,
  dailyRate: z.union([text, z.number()]),
  bedCapacity: z.union([text, z.number()]),
});

export async function addRoom(db: Db, hospitalId: string, input: z.infer<typeof roomInput>): Promise<Room> {
  const existing = await db.room.findMany({ where: { hospitalId }, select: { roomNumber: true } });
  const row = await db.room.create({
    data: { ...createRoom(input, existing), hospitalId },
    include: withOccupants,
  });
  return toRoom(row);
}

export const roomChange = z.object({ toggleStatus: z.literal(true) });

export async function toggleRoom(db: Db, hospitalId: string, id: string): Promise<Room> {
  const row = await findRow(db, hospitalId, id);
  const heldBeds = toggleHold(toRoom(row), row.heldBeds);
  return toRoom(await db.room.update({ where: { id }, data: { heldBeds, holdNote: '' }, include: withOccupants }));
}

export async function removeRoom(db: Db, hospitalId: string, id: string): Promise<void> {
  const row = await findRow(db, hospitalId, id);
  if (row.admissions.length > 0) {
    throw new AppError(`Room ${row.roomNumber} has admitted patients. Discharge them before deleting it.`);
  }
  await db.room.delete({ where: { id } });
}
