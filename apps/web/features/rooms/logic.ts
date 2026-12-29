import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Patient } from '../patients/types';
import type { Room } from './types';

const statusFor = (occupied: number, capacity: number): Room['status'] =>
  occupied >= capacity ? 'OCCUPIED' : 'AVAILABLE';

/** Fills gaps in a stored room. The bed count decides the status, so the two can't disagree. */
export function normalizeRoom(raw: any, index = 0): Room {
  const bedCapacity = Math.max(1, Math.floor(Number(raw?.bedCapacity)) || 1);
  const markedOccupied = ['OCCUPIED', 'FULLY OCCUPIED'].includes(String(raw?.status ?? '').toUpperCase());
  const counted = Math.max(0, Math.min(bedCapacity, Number(raw?.occupiedBeds) || 0));
  const occupiedBeds = counted > 0 ? counted : markedOccupied ? bedCapacity : 0;
  const rate = Number(raw?.dailyRate ?? NaN);
  return {
    id: raw?.id || `rm-${index + 1}`,
    roomNumber: String(raw?.roomNumber || index + 101),
    roomType: raw?.roomType || 'Private Recovery Room',
    category: raw?.category || raw?.roomType || 'IPD Ward',
    dailyRate: Number.isFinite(rate) ? Math.max(0, rate) : 2000,
    status: statusFor(occupiedBeds, bedCapacity),
    patientName: raw?.patientName || '',
    bedCapacity,
    occupiedBeds,
    occupants: Array.isArray(raw?.occupants) ? raw.occupants : [],
    currentOccupantGender: raw?.currentOccupantGender || '',
  };
}

export interface RoomInput {
  roomNumber: string;
  roomType: string;
  dailyRate: string | number;
  bedCapacity: string | number;
}

export function createRoom(input: RoomInput, existing: Room[]): Room {
  const roomNumber = input.roomNumber.trim();
  if (!roomNumber) throw new AppError('Please enter a valid room or bed number.');
  const dailyRate = Number(input.dailyRate);
  if (!Number.isFinite(dailyRate) || dailyRate < 0) {
    throw new AppError('Daily tariff rate must be 0 or a positive number.');
  }
  if (existing.some((room) => room.roomNumber.trim().toLowerCase() === roomNumber.toLowerCase())) {
    throw new AppError(`Room / Bed "${roomNumber}" already exists in this facility.`);
  }
  return normalizeRoom({ ...input, id: newId('rm'), roomNumber, dailyRate, category: input.roomType });
}

export function countOccupiedBeds(rooms: Room[]): number {
  return rooms.reduce((sum, room) => sum + room.occupiedBeds, 0);
}

type Admittable = Pick<Patient, 'fullName' | 'uhid' | 'gender'>;

/** Puts the patient in a free bed and returns the updated rooms. The input is not changed. */
export function admitPatient(rooms: Room[], roomId: string, patient: Admittable): Room[] {
  const target = rooms.find((room) => room.id === roomId);
  if (!target) throw new AppError('Please select a valid room or ward.');
  if (target.occupiedBeds >= target.bedCapacity) {
    throw new AppError(`Room ${target.roomNumber} is already at full bed capacity.`);
  }
  if (target.occupiedBeds > 0 && target.currentOccupantGender && target.currentOccupantGender !== patient.gender) {
    throw new AppError(
      `Ward Sharing Rule Warning: Room ${target.roomNumber} is currently occupied by ${target.currentOccupantGender} patient(s). Gender mixing in shared wards is restricted.`
    );
  }
  const occupiedBeds = target.occupiedBeds + 1;
  const updated: Room = {
    ...target,
    occupiedBeds,
    status: statusFor(occupiedBeds, target.bedCapacity),
    patientName: patient.fullName,
    currentOccupantGender: patient.gender,
    occupants: [
      ...target.occupants,
      { patientName: patient.fullName, uhid: patient.uhid, gender: patient.gender },
    ],
  };
  return rooms.map((room) => (room.id === roomId ? updated : room));
}

/**
 * Frees the patient's bed. The occupant list is the most reliable match; the room number in the
 * care status and the room's patient name cover older records. At most one room changes.
 */
export function releaseBed(rooms: Room[], patient: Pick<Patient, 'fullName' | 'uhid' | 'careStatus'>): Room[] {
  const numberInStatus = /Room\s+([^(]+?)\s*\(/i.exec(patient.careStatus ?? '')?.[1];
  const target =
    rooms.find((room) => room.occupants.some((occupant) => occupant.uhid === patient.uhid)) ??
    rooms.find((room) => room.occupiedBeds > 0 && room.roomNumber.trim() === numberInStatus) ??
    rooms.find((room) => room.occupiedBeds > 0 && room.patientName.toLowerCase() === patient.fullName.toLowerCase());
  if (!target) return rooms;

  const occupants = target.occupants.filter((occupant) => occupant.uhid !== patient.uhid);
  const occupiedBeds = Math.max(0, target.occupiedBeds - 1);
  const updated: Room = {
    ...target,
    occupiedBeds,
    occupants,
    status: statusFor(occupiedBeds, target.bedCapacity),
    patientName: occupants[occupants.length - 1]?.patientName ?? '',
    currentOccupantGender: occupiedBeds > 0 ? target.currentOccupantGender : '',
  };
  return rooms.map((room) => (room.id === target.id ? updated : room));
}

/** Manual switch between empty and fully held. */
export function toggleRoomStatus(room: Room): Room {
  if (room.status === 'OCCUPIED') {
    return { ...room, status: 'AVAILABLE', occupiedBeds: 0, patientName: '', occupants: [], currentOccupantGender: '' };
  }
  return {
    ...room,
    status: 'OCCUPIED',
    occupiedBeds: room.bedCapacity,
    patientName: room.patientName || 'Manual Hold',
  };
}
