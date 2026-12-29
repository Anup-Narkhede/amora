import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createAppointment } from '@/features/appointments/logic';
import { adjustStock, createInventoryItem, defaultExpiryDate } from '@/features/inventory/logic';
import { createProtocol, logDayCompleted } from '@/features/panchakarma/logic';
import { blankMedication, createPrescription } from '@/features/prescriptions/logic';
import { buildDays, buildSchedule } from '@/features/schedule/logic';
import { cleanSettings, EMPTY_SETTINGS } from '@/features/settings/logic';
import { issueLicense, verifyLicense } from '@/features/license/server';
import { createTreatment } from '@/features/treatments/logic';
import { patient } from '../fixtures/records';

describe('createAppointment', () => {
  const input = { appointmentType: 'OPD', date: '2026-12-29', timeSlot: '10 AM', therapistOrDoctor: ' ', notes: '' };
  it('books a registered or walk-in patient', () => {
    expect(createAppointment(input, patient())).toMatchObject({ patientName: 'Ramesh Patil', status: 'SCHEDULED', therapistOrDoctor: 'Attending Physician' });
    expect(createAppointment(input)).toMatchObject({ patientName: 'Walk-in Patient', uhid: 'PAT-WALKIN' });
  });
  it('needs a date', () => expect(() => createAppointment({ ...input, date: '' })).toThrow('date'));
});

describe('createPrescription', () => {
  const input = { doctorName: 'Dr. V', diagnosis: 'Vata', instructions: '', medications: [{ ...blankMedication(), medicineName: ' Triphala ' }, blankMedication()] };
  it('keeps only the filled medicine lines', () => {
    const { medications } = createPrescription(input, patient());
    expect(medications.map((item) => item.medicineName)).toEqual(['Triphala']);
  });
  it('rejects missing details', () => {
    expect(() => createPrescription(input, undefined)).toThrow('registered patient');
    expect(() => createPrescription({ ...input, diagnosis: '' }, patient())).toThrow('diagnosis');
    expect(() => createPrescription({ ...input, medications: [blankMedication()] }, patient())).toThrow('medicine');
  });
});

describe('inventory', () => {
  const input = { name: 'Oil', category: 'Taila', unit: 'L', stockQuantity: '5', unitPrice: '10', reorderLevel: '2', batchNumber: 'B1', expiryDate: '' };
  it('converts numbers and rejects bad ones', () => {
    expect(createInventoryItem(input, [])).toMatchObject({ stockQuantity: 5, unitPrice: 10 });
    expect(() => createInventoryItem({ ...input, unitPrice: '-1' }, [])).toThrow('Unit price');
    expect(() => createInventoryItem({ ...input, stockQuantity: '' }, [])).toThrow('Stock quantity');
  });
  it('rejects the same name and batch', () => {
    const item = createInventoryItem(input, []);
    expect(() => createInventoryItem({ ...input, name: ' OIL ' }, [item])).toThrow('already exists');
    expect(createInventoryItem({ ...input, batchNumber: 'B2' }, [item]).batchNumber).toBe('B2');
  });
  it('never drops stock below zero', () => {
    const item = createInventoryItem(input, []);
    expect(adjustStock(item, 3).stockQuantity).toBe(8);
    expect(adjustStock(item, -9).stockQuantity).toBe(0);
  });
  it('expires a year from today', () => expect(defaultExpiryDate(new Date(2026, 11, 29))).toBe('2027-12-29'));
});

describe('Panchakarma protocols', () => {
  const input = { therapyName: 'Shirodhara', stage: 'Main', therapistName: 'Anand', startDate: '2026-12-28', totalDays: '2', notes: '' };
  it('moves from scheduled to completed', () => {
    const created = createProtocol(input, patient());
    const first = logDayCompleted(created);
    const second = logDayCompleted(first);
    expect([created, first, second].map((item) => item.status)).toEqual(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']);
    expect(logDayCompleted(second).completedDays).toBe(2);
  });
  it('needs a patient and at least one day', () => {
    expect(() => createProtocol(input, undefined)).toThrow('patient');
    expect(createProtocol({ ...input, totalDays: '-3' }, patient()).totalDays).toBe(1);
  });
  it('B3: is listed for its own patient until completed', () => {
    const protocol = createProtocol(input, patient());
    expect(buildSchedule(patient(), [protocol], [], '2026-12-29')[0].dailyBreakdown.map((day) => day.statusTag)).toEqual(['PAST', 'TODAY']);
    expect(buildSchedule(patient({ id: 'other' }), [protocol], [], '2026-12-29')).toEqual([]);
    expect(buildSchedule(patient(), [{ ...protocol, status: 'COMPLETED' }], [], '2026-12-29')).toEqual([]);
  });
});

describe('buildDays', () => {
  it('crosses a year end', () =>
    expect(buildDays('2026-12-31', 2, '2026-12-31').map((day) => day.dateStr)).toEqual(['2026-12-31', '2027-01-01']));
  it('reads display dates, and treats bad ones as today', () => {
    expect(buildDays('Dec 29, 2026', 1, '2026-12-29')[0].statusTag).toBe('TODAY');
    expect(buildDays('bad', 1, '2026-12-29')[0].dateStr).toBe('2026-12-29');
  });
  it('is limited to 1–90 days', () => {
    expect(buildDays('2026-01-01', 0, '2026-01-01')).toHaveLength(1);
    expect(buildDays('2026-01-01', 500, '2026-01-01')).toHaveLength(90);
  });
});

it('createTreatment needs a name and price', () => {
  const input = { treatmentName: ' Nasya ', category: 'Panchakarma', price: '700', duration: '', description: '', gstRate: 5, sacCode: ' 9993 ' };
  expect(createTreatment(input)).toMatchObject({ treatmentName: 'Nasya', price: '700', duration: '45 Mins', gstRate: 5, sacCode: '9993' });
  expect(() => createTreatment({ ...input, gstRate: 7 })).toThrow('GST');
  for (const price of ['', '-1', 'abc']) expect(() => createTreatment({ ...input, price })).toThrow('valid treatment');
});

it('settings need a name, phone and address', () => {
  expect(() => cleanSettings(EMPTY_SETTINGS)).toThrow('required');
  expect(cleanSettings({ ...EMPTY_SETTINGS, hospitalName: ' A ', phone: '1', address: 'x' }).hospitalName).toBe('A');
});

describe('licenses', () => {
  const pair = () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    return {
      publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
      privateKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
    };
  };
  const seller = pair();
  const today = '2026-12-29';
  const hospital = (licenseKey: string | null, id = 'h1') => ({ id, licenseKey, createdAt: new Date('2026-12-01T06:00:00Z') });
  const check = (licenseKey: string | null, id?: string, on = today) => verifyLicense(hospital(licenseKey, id), on, seller.publicKey);
  const key = issueLicense({ hospitalId: 'h1', tier: 'STARTER', expires: '2027-12-31' }, seller.privateKey);

  it('are not needed unless a public key is set', () =>
    expect(verifyLicense(hospital(null), today, '')).toMatchObject({ isRequired: false, isValid: true }));
  it('give a 30-day trial first', () => {
    expect(check(null)).toMatchObject({ isValid: true, statusMessage: 'Trial: 2 days left.' });
    expect(check(null, 'h1', '2027-01-05').isValid).toBe(false);
  });
  it('work until their last day, only for their hospital', () => {
    expect(check(key).isValid).toBe(true);
    expect(check(key, 'h1', '2027-12-31').isValid).toBe(true);
    expect(check(key, 'h1', '2028-01-01').isValid).toBe(false);
    expect(check(key, 'h2').isValid).toBe(false);
  });
  it('cannot be forged or changed', () => {
    const [, signature] = key.split('.');
    const longer = Buffer.from(JSON.stringify({ hospitalId: 'h1', tier: 'STARTER', expires: '2099-12-31' })).toString('base64url');
    expect(check(`${longer}.${signature}`).isValid).toBe(false);
    expect(check(issueLicense({ hospitalId: 'h1', tier: 'STARTER', expires: '2099-12-31' }, pair().privateKey)).isValid).toBe(false);
    for (const bad of ['x', 'x.y', '.', `${key}x.z`]) expect(check(bad).isValid).toBe(false);
  });
});
