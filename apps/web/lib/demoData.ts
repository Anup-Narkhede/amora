import type { Invoice } from '@/features/billing/types';
import type { InventoryItem } from '@/features/inventory/logic';
import type { Patient } from '@/features/patients/types';
import type { Room } from '@/features/rooms/types';
import type { HospitalSettings } from '@/features/settings/logic';
import type { Staff } from '@/features/staff/types';
import type { Treatment } from '@/features/treatments/logic';

/** Sample records for the main hospital. Each is saved the first time it's needed. */

export const DEMO_PATIENTS: Patient[] = [
  {
    id: 'santosh-raskar-002',
    fullName: 'Santosh Raskar',
    uhid: 'UHID-2026-0002',
    gender: 'MALE',
    phone: '9823222862',
    email: 'santoshraskar2014.sr@gmail.com',
    careStatus: 'OPD Outpatient',
  },
  {
    id: 'ekta-tyagi-001',
    fullName: 'Ekta Tyagi',
    uhid: 'UHID-2026-0001',
    gender: 'FEMALE',
    phone: '123456',
    email: 'ekta@amora.com',
    careStatus: 'OPD Outpatient',
  },
];

export const DEMO_STAFF: Staff[] = [
  {
    id: 'staff-1',
    staffName: 'Dr. Vivek Tyagi',
    roleType: 'Doctor / Physician',
    credentials: 'Dr. Vivek Tyagi (BAMS), Reg No: MAH-AYUSH-101',
    department: 'Senior Ayurvedic Physician',
    phone: '+91 8884709876',
    status: 'Active',
    pin: '1234',
  },
  {
    id: 'staff-2',
    staffName: 'Dr. Rajesh',
    roleType: 'Doctor / Physician',
    credentials: 'BAMS, Reg No: MAH-AYUSH-102',
    department: 'Ayurveda & Panchakarma',
    status: 'Active',
    pin: '1234',
  },
  {
    id: 'staff-3',
    staffName: 'Anand',
    roleType: 'Therapist',
    credentials: 'Certified Panchakarma Therapist',
    department: 'Therapy & Massage Unit',
    phone: '+91 9823000000',
    status: 'Active',
    pin: '1234',
  },
  {
    id: 'staff-4',
    staffName: 'Priya Sharma',
    roleType: 'Nursing Staff',
    credentials: 'GNM / Staff Nurse',
    department: 'IPD Nursing Station',
    phone: '+91 9823111111',
    status: 'Active',
    pin: '1234',
  },
];

export const DEMO_ROOMS: Room[] = [
  {
    id: 'rm-101',
    roomNumber: '101',
    roomType: 'Deluxe Panchakarma Suite',
    category: 'Suite',
    dailyRate: 3500,
    status: 'AVAILABLE',
    patientName: '',
    bedCapacity: 1,
    occupiedBeds: 0,
    occupants: [],
    currentOccupantGender: '',
  },
  {
    id: 'rm-102',
    roomNumber: '102',
    roomType: 'Standard IPD Bed',
    category: 'General Ward',
    dailyRate: 1500,
    status: 'OCCUPIED',
    patientName: 'Santosh Raskar',
    bedCapacity: 1,
    occupiedBeds: 1,
    occupants: [],
    currentOccupantGender: '',
  },
  {
    id: 'rm-103',
    roomNumber: '103',
    roomType: 'Private Recovery Room',
    category: 'Private',
    dailyRate: 2500,
    status: 'AVAILABLE',
    patientName: '',
    bedCapacity: 1,
    occupiedBeds: 0,
    occupants: [],
    currentOccupantGender: '',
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

export const DEMO_TREATMENTS: Treatment[] = [
  {
    id: 't-1',
    treatmentName: 'Abhyanga & Swedana',
    category: 'Panchakarma',
    price: '1200',
    duration: '60 Mins',
    description: 'Full body herbal oil massage followed by steam',
  },
  {
    id: 't-2',
    treatmentName: 'Shirodhara',
    category: 'Panchakarma',
    price: '1500',
    duration: '45 Mins',
    description: 'Continuous stream of medicated oil on forehead',
  },
  {
    id: 't-3',
    treatmentName: 'Kati Basti',
    category: 'Panchakarma',
    price: '800',
    duration: '30 Mins',
    description: 'Retaining warm medicated oil over lower back',
  },
  {
    id: 't-4',
    treatmentName: 'Naadi Pariksha / Consultation',
    category: 'Consultation',
    price: '300',
    duration: '20 Mins',
    description: 'Pulse diagnosis and constitutional evaluation',
  },
  {
    id: 't-5',
    treatmentName: 'Janu Basti',
    category: 'Panchakarma',
    price: '900',
    duration: '30 Mins',
    description: 'Targeted knee joint oil retention therapy',
  },
];

export const DEMO_INVENTORY: InventoryItem[] = [
  {
    id: '1',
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
    id: '2',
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

export const DEMO_INVOICES: Invoice[] = [
  {
    id: 'inv-1001',
    invoiceNo: 'INV-2026-001',
    patientName: 'Santosh Raskar',
    serviceName: 'Naadi Pariksha & Consultation',
    items: [{ description: 'Naadi Pariksha & Consultation', amount: 300 }],
    amount: 300,
    status: 'PAID',
    paymentMode: 'UPI',
    date: '2026-10-28',
  },
  {
    id: 'inv-1002',
    invoiceNo: 'INV-2026-002',
    patientName: 'Ekta Tyagi',
    serviceName: 'Shirodhara Therapy Session',
    items: [{ description: 'Shirodhara Therapy Session', amount: 2500 }],
    amount: 2500,
    status: 'PAID',
    paymentMode: 'Cash',
    date: '2026-10-29',
  },
];
