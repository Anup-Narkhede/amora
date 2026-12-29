import type { Patient } from '@/features/patients/types';
import { normalizeRoom } from '@/features/rooms/logic';
import type { Room } from '@/features/rooms/types';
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

export const room = (overrides: Partial<Room> = {}): Room =>
  normalizeRoom({ id: 'rm-1', roomNumber: '101', roomType: 'Suite', dailyRate: 1000, bedCapacity: 1, ...overrides });

export const user = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: 'staff-9',
  staffName: 'Anand',
  roleType: 'Therapist',
  hospitalId: 'amora-main',
  ...overrides,
});

export const staff = (overrides: Partial<Staff> = {}): Staff => ({
  id: 'staff-9',
  staffName: 'Anand',
  roleType: 'Therapist',
  credentials: 'Certified Therapist',
  department: 'Therapy Unit',
  ...overrides,
});
