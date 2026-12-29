import type { Patient } from '@/features/patients/types';
import { describeRoom, type StoredRoom } from '@/features/rooms/logic';
import type { Occupant, Room } from '@/features/rooms/types';
import type { SessionUser } from '@/features/session/types';
import type { Staff } from '@/features/staff/types';

export const patient = (overrides: Partial<Patient> = {}): Patient => ({
  id: 'pat-1',
  fullName: 'Ramesh Patil',
  uhid: 'UHID-2026-0001',
  gender: 'MALE',
  phone: '9000000001',
  careStatus: 'OPD Outpatient',
  ...overrides,
});

export const occupant = (gender = 'MALE', patientName = 'Ramesh Patil'): Occupant => ({
  patientName,
  uhid: patientName,
  gender,
});

export const room = (overrides: Partial<StoredRoom> = {}, occupants: Occupant[] = []): Room =>
  describeRoom(
    {
      id: 'rm-1',
      roomNumber: '101',
      roomType: 'Suite',
      category: 'Suite',
      dailyRate: 1000,
      bedCapacity: 1,
      heldBeds: 0,
      holdNote: '',
      ...overrides,
    },
    occupants
  );

export const user = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: 'staff-9',
  staffName: 'Anand',
  roleType: 'Therapist',
  credentials: 'Certified Therapist',
  permissions: {},
  ...overrides,
});

export const staff = (overrides: Partial<Staff> = {}): Staff => ({
  ...user(),
  department: 'Therapy Unit',
  phone: '',
  status: 'Active',
  isSetupAdmin: false,
  isLocked: false,
  ...overrides,
});
