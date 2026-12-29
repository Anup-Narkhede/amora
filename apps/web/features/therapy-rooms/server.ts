import type { TherapyRoom as TherapyRoomRow } from '@prisma/client';
import { z } from 'zod';
import { todayLocal } from '@/lib/dates';
import { AppError, notFound } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { toDbDate, type Db } from '@/lib/server/db';
import { text } from '@/lib/server/fields';
import { checkTherapyRoom, type TherapyRoom } from './logic';

const toTherapyRoom = ({ id, name, capacity }: TherapyRoomRow): TherapyRoom => ({ id, name, capacity });

export const therapyRoomInput = z.strictObject({ name: text, capacity: z.number().describe('Patients who can be treated at once') });
type Input = z.infer<typeof therapyRoomInput>;

export async function listTherapyRooms(db: Db, hospitalId: string): Promise<TherapyRoom[]> {
  return (await db.therapyRoom.findMany({ where: { hospitalId }, orderBy: { name: 'asc' } })).map(toTherapyRoom);
}

export async function addTherapyRoom(db: Db, hospitalId: string, input: Input): Promise<TherapyRoom> {
  const data = checkTherapyRoom(input, await listTherapyRooms(db, hospitalId));
  return toTherapyRoom(await db.therapyRoom.create({ data: { ...data, id: newId('thr'), hospitalId } }));
}

async function findOthers(db: Db, hospitalId: string, id: string): Promise<{ room: TherapyRoom; others: TherapyRoom[] }> {
  const rooms = await listTherapyRooms(db, hospitalId);
  const room = rooms.find((item) => item.id === id);
  if (!room) throw notFound('The therapy room');
  return { room, others: rooms.filter((item) => item !== room) };
}

export async function editTherapyRoom(db: Db, hospitalId: string, id: string, input: Input): Promise<TherapyRoom> {
  const { others } = await findOthers(db, hospitalId, id);
  return toTherapyRoom(await db.therapyRoom.update({ where: { id }, data: checkTherapyRoom(input, others) }));
}

export async function removeTherapyRoom(db: Db, hospitalId: string, id: string): Promise<void> {
  const { room } = await findOthers(db, hospitalId, id);
  const upcoming = await db.appointment.count({
    where: { therapyRoomId: id, status: 'SCHEDULED', date: { gte: toDbDate(todayLocal()) } },
  });
  if (upcoming > 0) {
    throw new AppError(`${room.name} has ${upcoming} upcoming ${upcoming === 1 ? 'appointment' : 'appointments'}. Move or cancel ${upcoming === 1 ? 'it' : 'them'} first.`);
  }
  // Past bookings keep the name.
  await db.appointment.updateMany({ where: { therapyRoomId: id }, data: { placeName: room.name } });
  await db.therapyRoom.delete({ where: { id } });
}
