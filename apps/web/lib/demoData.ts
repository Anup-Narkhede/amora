import type { Invoice } from '@/features/billing/types';
import type { InventoryItem } from '@/features/inventory/logic';
import type { Patient } from '@/features/patients/types';
import type { StoredRoom } from '@/features/rooms/logic';
import type { HospitalSettings } from '@/features/settings/logic';
import type { Staff } from '@/features/staff/types';
import type { Treatment } from '@/features/treatments/logic';

/** Only for demo data on your own computer. */
export const DEMO_PIN = '1234';

/** Sample records for a new local database. IDs are assigned when they're saved. */

export const DEMO_PATIENTS: Pick<Patient, 'fullName' | 'uhid' | 'gender' | 'phone' | 'email'>[] = [
  {
    fullName: 'Santosh Raskar',
    uhid: 'UHID-2026-0002',
    gender: 'MALE',
    phone: '9823222862',
    email: 'santoshraskar2014.sr@gmail.com',
  },
  {
    fullName: 'Ekta Tyagi',
    uhid: 'UHID-2026-0001',
    gender: 'FEMALE',
    phone: '123456',
    email: 'ekta@amora.com',
  },
];

export const DEMO_STAFF: Pick<Staff, 'staffName' | 'roleType' | 'credentials' | 'department' | 'phone'>[] = [
  {
    staffName: 'Dr. Vivek Tyagi',
    roleType: 'Doctor / Physician',
    credentials: 'Dr. Vivek Tyagi (BAMS), Reg No: MAH-AYUSH-101',
    department: 'Senior Ayurvedic Physician',
    phone: '+91 8884709876',
  },
  {
    staffName: 'Dr. Rajesh',
    roleType: 'Doctor / Physician',
    credentials: 'BAMS, Reg No: MAH-AYUSH-102',
    department: 'Ayurveda & Panchakarma',
    phone: '',
  },
  {
    staffName: 'Anand',
    roleType: 'Therapist',
    credentials: 'Certified Panchakarma Therapist',
    department: 'Therapy & Massage Unit',
    phone: '+91 9823000000',
  },
  {
    staffName: 'Priya Sharma',
    roleType: 'Nursing Staff',
    credentials: 'GNM / Staff Nurse',
    department: 'IPD Nursing Station',
    phone: '+91 9823111111',
  },
];

export const DEMO_ROOMS: Omit<StoredRoom, 'id'>[] = [
  {
    roomNumber: '101',
    roomType: 'Deluxe Panchakarma Suite',
    category: 'Suite',
    dailyRate: 3500,
    bedCapacity: 1,
    heldBeds: 0,
    holdNote: '',
  },
  {
    roomNumber: '102',
    roomType: 'Standard IPD Bed',
    category: 'General Ward',
    dailyRate: 1500,
    bedCapacity: 1,
    heldBeds: 1,
    holdNote: 'Manual Hold',
  },
  {
    roomNumber: '103',
    roomType: 'Private Recovery Room',
    category: 'Private',
    dailyRate: 2500,
    bedCapacity: 1,
    heldBeds: 0,
    holdNote: '',
  },
];

export const DEMO_SETTINGS: HospitalSettings = {
  hospitalName: 'Amora Panchkarma & Wellness Center',
  tagline: 'Advanced Panchakarma & Ayurvedic Care',
  address:
    'Radhabai Raghu Raskar Chowk, near Pride World City Rd, Charholi Budruk, Pune, Maharashtra 412105',
  phone: '+91 9823222862',
  email: 'contact@amorawellness.com',
  registrationNo: 'REG-MH-2026-88',
  gstin: '27AAAAA0000A1Z5',
  primaryPhysician: 'Dr. Vivek Tyagi (BAMS)',
};

export const DEMO_TREATMENTS: Omit<Treatment, 'id'>[] = [
  {
    treatmentName: 'Abhyanga & Swedana',
    category: 'Panchakarma',
    price: '1200',
    duration: '60 Mins',
    description: 'Full body herbal oil massage followed by steam',
    gstRate: 0,
    sacCode: '',
    givenIn: 'THERAPY_ROOM',
  },
  {
    treatmentName: 'Shirodhara',
    category: 'Panchakarma',
    price: '1500',
    duration: '45 Mins',
    description: 'Continuous stream of medicated oil on forehead',
    gstRate: 0,
    sacCode: '',
    givenIn: 'THERAPY_ROOM',
  },
  {
    treatmentName: 'Kati Basti',
    category: 'Panchakarma',
    price: '800',
    duration: '30 Mins',
    description: 'Retaining warm medicated oil over lower back',
    gstRate: 0,
    sacCode: '',
    givenIn: 'EITHER',
  },
  {
    treatmentName: 'Naadi Pariksha / Consultation',
    category: 'Consultation',
    price: '300',
    duration: '20 Mins',
    description: 'Pulse diagnosis and constitutional evaluation',
    gstRate: 0,
    sacCode: '',
    givenIn: 'NO_ROOM',
  },
  {
    treatmentName: 'Janu Basti',
    category: 'Panchakarma',
    price: '900',
    duration: '30 Mins',
    description: 'Targeted knee joint oil retention therapy',
    gstRate: 0,
    sacCode: '',
    givenIn: 'NOT_SET',
  },
];

export const DEMO_THERAPY_ROOMS = [
  { name: 'Therapy Room 1', capacity: 1 },
  { name: 'Therapy Room 2', capacity: 2 },
];

/** `meals` are positions in the default meal times. */
export const DEMO_DISHES = [
  { name: 'Mung Yusha', meals: [2, 3], tags: 'Light, no salt', allergens: '' },
  { name: 'Laja Manda', meals: [0, 2], tags: 'Light, soft', allergens: '' },
  { name: 'Khichdi with ghee', meals: [1, 3], tags: 'Warm, mild', allergens: 'milk' },
  { name: 'Buttermilk (Takra)', meals: [], tags: '', allergens: 'milk', isCharged: true, price: 40 },
];

export const DEMO_INVENTORY: Omit<InventoryItem, 'id'>[] = [
  {
    name: 'Mahanarayana Taila',
    category: 'Taila / Oil',
    stockQuantity: 50,
    unit: 'Liters',
    unitPrice: 1500,
    reorderLevel: 10,
    batchNumber: 'BATCH-1092',
    expiryDate: '2027-05-15',
  },
  {
    name: 'Yogaraja Guggulu',
    category: 'Vati / Tablet',
    stockQuantity: 500,
    unit: 'Tablets',
    unitPrice: 15,
    reorderLevel: 100,
    batchNumber: 'BATCH-8821',
    expiryDate: '2027-08-30',
  },
];

export const DEMO_INVOICES: Omit<Invoice, 'id' | 'insuranceAmount' | 'insuranceReceived' | 'insuranceDue' | 'discount' | 'taxAmount'>[] = [
  {
    invoiceNo: 'INV-2026-001',
    patientName: 'Santosh Raskar',
    serviceName: 'Naadi Pariksha & Consultation',
    items: [{ description: 'Naadi Pariksha & Consultation', amount: 300, taxable: 300, gstRate: 0, tax: 0, sacCode: '' }],
    amount: 300,
    status: 'PAID',
    paymentMode: 'UPI',
    date: '2026-10-28',
  },
  {
    invoiceNo: 'INV-2026-002',
    patientName: 'Ekta Tyagi',
    serviceName: 'Shirodhara Therapy Session',
    items: [{ description: 'Shirodhara Therapy Session', amount: 2500, taxable: 2500, gstRate: 0, tax: 0, sacCode: '' }],
    amount: 2500,
    status: 'PAID',
    paymentMode: 'Cash',
    date: '2026-10-29',
  },
];
