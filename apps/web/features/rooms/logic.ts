import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';
import type { Occupant, Room } from './types';

export interface StoredRoom {
  id: string;
  roomNumber: string;
  roomType: string;
  category: string;
  dailyRate: number;
  bedCapacity: number;
  heldBeds: number;
  holdNote: string;
}

/** A room with its occupancy worked out from the patients in it and any beds held by hand. */
export function describeRoom({ heldBeds, holdNote, ...room }: StoredRoom, occupants: Occupant[]): Room {
  const occupiedBeds = Math.min(room.bedCapacity, occupants.length + heldBeds);
  return {
    ...room,
    occupiedBeds,
    status: occupiedBeds >= room.bedCapacity ? 'OCCUPIED' : 'AVAILABLE',
    patientName: occupants[occupants.length - 1]?.patientName ?? (heldBeds > 0 ? holdNote || 'Manual Hold' : ''),
    occupants,
    currentOccupantGender: occupants[0]?.gender ?? '',
  };
}

export interface RoomInput {
  roomNumber: string;
  roomType: string;
  dailyRate: string | number;
  bedCapacity: string | number;
}

export function createRoom(input: RoomInput, existing: Pick<Room, 'roomNumber'>[]): StoredRoom {
  const roomNumber = input.roomNumber.trim();
  if (!roomNumber) throw new AppError('Please enter a valid room or bed number.');
  const dailyRate = Number(input.dailyRate);
  if (!Number.isFinite(dailyRate) || dailyRate < 0) {
    throw new AppError('Daily tariff rate must be 0 or a positive number.');
  }
  if (existing.some((room) => room.roomNumber.trim().toLowerCase() === roomNumber.toLowerCase())) {
    throw new AppError(`Room / Bed "${roomNumber}" already exists in this facility.`);
  }
  return {
    id: newId('rm'),
    roomNumber,
    roomType: input.roomType,
    category: input.roomType,
    dailyRate,
    bedCapacity: Math.max(1, Math.floor(Number(input.bedCapacity)) || 1),
    heldBeds: 0,
    holdNote: '',
  };
}

export function countOccupiedBeds(rooms: Room[]): number {
  return rooms.reduce((sum, room) => sum + room.occupiedBeds, 0);
}

/** Throws when the patient can't be put in this room. */
export function checkAdmission(room: Room, patient: Pick<Patient, 'gender'>): void {
  if (room.occupiedBeds >= room.bedCapacity) {
    throw new AppError(`Room ${room.roomNumber} is already at full bed capacity.`);
  }
  if (room.currentOccupantGender && room.currentOccupantGender !== patient.gender) {
    throw new AppError(
      `Ward Sharing Rule Warning: Room ${room.roomNumber} is currently occupied by ${room.currentOccupantGender} patient(s). Gender mixing in shared wards is restricted.`
    );
  }
}

/** The beds to hold after a manual status switch. Beds with patients in them can't be switched off. */
export function toggleHold(room: Room, heldBeds: number): number {
  if (room.status === 'AVAILABLE') return room.bedCapacity - room.occupants.length;
  if (heldBeds > 0) return 0;
  throw new AppError(`Room ${room.roomNumber} has admitted patients. Discharge them to free the bed.`);
}
