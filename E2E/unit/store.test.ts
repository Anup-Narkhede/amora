import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoiceStore } from '@/features/billing/store';
import { admitToRoom, dischargePatient } from '@/features/ipd/service';
import { patientStore } from '@/features/patients/store';
import { roomStore } from '@/features/rooms/store';
import { createCollection } from '@/lib/store';

type Item = { id: string; value: number };
const MAIN = 'tenant_amora-main_';
let storage: Map<string, string>;

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('alert', vi.fn());
});

const useHospital = (id: string) => storage.set('amora_active_hospital_id', id);
const lockHospital = () => storage.set(`${MAIN}hospital_license_info`, JSON.stringify({ key: 'expired' }));

describe('a collection', () => {
  const store = createCollection<Item>('items', { seed: [{ id: 'demo', value: 1 }], legacyKeys: ['old_items'] });

  it('creates, reads, updates and removes', async () => {
    await store.create({ id: 'a', value: 2 });
    expect((await store.list()).map((item) => item.id)).toEqual(['a', 'demo']);
    await store.update('a', { value: 3 });
    await store.update('a', (item) => ({ ...item, value: item.value + 1 }));
    expect(await store.get('a')).toEqual({ id: 'a', value: 4 });
    await store.remove('a');
    expect(await store.get('a')).toBeNull();
  });
  it('B1: saves demo data the first time it is shown', async () => {
    await store.list();
    expect(JSON.parse(storage.get(`${MAIN}items`)!)).toEqual([{ id: 'demo', value: 1 }]);
  });
  it('keeps an emptied list empty', async () => {
    await store.remove('demo');
    expect(await store.list()).toEqual([]);
  });
  it('keeps both of two changes made at once', async () => {
    await Promise.all([store.create({ id: 'a', value: 1 }), store.create({ id: 'b', value: 1 })]);
    expect(await store.list()).toHaveLength(3);
  });
  it('prefers older saved data to demo data', async () => {
    storage.set('old_items', JSON.stringify([{ id: 'old', value: 9 }]));
    expect(await store.list()).toEqual([{ id: 'old', value: 9 }]);
  });
  it('keeps hospitals apart', async () => {
    await store.create({ id: 'a', value: 1 });
    useHospital('other');
    expect(await store.list()).toEqual([]);
  });
  it('reports damaged data instead of overwriting it', async () => {
    storage.set(`${MAIN}items`, '{broken');
    await expect(store.create({ id: 'a', value: 1 })).rejects.toThrow('damaged');
    expect(storage.get(`${MAIN}items`)).toBe('{broken');
  });
  it('reports updates to a missing record', async () =>
    expect(store.update('missing', { value: 1 })).rejects.toThrow('no longer exists'));
  it('can still be read, but not changed, when the license has expired', async () => {
    lockHospital();
    expect(await store.list()).toHaveLength(1);
    await expect(store.create({ id: 'a', value: 1 })).rejects.toThrow('read-only');
  });
});

it('B2: invoices saved under the older name are still listed, once', async () => {
  storage.set(`${MAIN}billing_invoices`, JSON.stringify([{ id: '1', invoiceNo: 'INV-1', amount: 5 }]));
  storage.set(`${MAIN}invoices_list`, JSON.stringify([{ id: '1', invoiceNo: 'INV-1', amount: 5 }, { id: '2', total: 7 }]));
  expect((await invoiceStore.list()).map((invoice) => invoice.amount)).toEqual([5, 7]);
});

describe('admission and discharge', () => {
  it('B1: updates the patient and room, and keeps everyone else', async () => {
    await admitToRoom('ekta-tyagi-001', 'rm-101');
    expect(await patientStore.list()).toHaveLength(2);
    expect((await patientStore.get('UHID-2026-0001'))?.careStatus).toContain('IPD Hospitalized (Room 101');
    expect((await roomStore.get('rm-101'))?.status).toBe('OCCUPIED');

    await dischargePatient('ekta-tyagi-001');
    expect((await patientStore.get('ekta-tyagi-001'))?.careStatus).toBe('Discharged (Pending Bill Settlement)');
    expect((await roomStore.get('rm-101'))?.status).toBe('AVAILABLE');
  });
  it('refuses to admit twice or discharge an outpatient', async () => {
    await expect(dischargePatient('ekta-tyagi-001')).rejects.toThrow('not currently admitted');
    await admitToRoom('ekta-tyagi-001', 'rm-101');
    await expect(admitToRoom('ekta-tyagi-001', 'rm-103')).rejects.toThrow('already admitted');
    expect((await roomStore.get('rm-103'))?.occupiedBeds).toBe(0);
  });
  it('leaves the patient unchanged when the room is full', async () => {
    await expect(admitToRoom('ekta-tyagi-001', 'rm-102')).rejects.toThrow('full bed capacity');
    expect((await patientStore.get('ekta-tyagi-001'))?.careStatus).toBe('OPD Outpatient');
  });
});
