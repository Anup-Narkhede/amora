import { describe, expect, it } from 'vitest';
import { todayLocal } from '@/lib/dates';
import { prisma } from '@/lib/server/db';
import { demoHospital } from './client';

const newPatient = (fullName: string, gender = 'MALE') => ({ fullName, phone: '9', gender, email: '', dob: '' });
const newRoom = (roomNumber: string, bedCapacity: number) => ({ roomNumber, roomType: 'Ward', dailyRate: '999.50', bedCapacity: String(bedCapacity) });

describe('patients', () => {
  it('are saved, and found by ID or UHID', async () => {
    const { client } = await demoHospital();
    const { data } = await client.post('patients', { ...newPatient(' Asha  Rao '), dob: '2000-01-31' });
    expect(data).toMatchObject({ fullName: 'Asha Rao', dob: '2000-01-31', careStatus: 'OPD Outpatient' });
    expect((await client.get(`patients/${data.uhid}`)).data.id).toBe(data.id);
    expect((await client.get('patients')).data[0].id).toBe(data.id);
  });
  it('explain what is wrong with bad input', async () => {
    const { client } = await demoHospital();
    expect(await client.post('patients', newPatient(''))).toMatchObject({ status: 400, data: { error: expect.stringContaining('required') } });
    expect((await client.post('patients', { fullName: 'A' })).status).toBe(400);
    expect((await client.post('patients', { ...newPatient('A'), dob: '2000-13-45' })).status).toBe(400);
  });
  it('B8: get different UHIDs even when added at the same moment', async () => {
    const { client } = await demoHospital();
    const replies = await Promise.all(Array.from({ length: 8 }, (_, i) => client.post('patients', newPatient(`P${i}`))));
    expect(replies.map((reply) => reply.status)).toEqual(Array(8).fill(200));
    expect(new Set(replies.map((reply) => reply.data.uhid)).size).toBe(8);
  });
});

describe('admission and discharge', () => {
  it('fills the bed, frees it again, and keeps the stay', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    const admitted = await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    expect(admitted.data.patient.careStatus).toBe('IPD Hospitalized (Room 101 (Deluxe Panchakarma Suite))');
    expect(admitted.data.room).toMatchObject({ status: 'OCCUPIED', patientName: 'Ekta Tyagi' });
    expect((await client.post(`patients/${ekta}/admission`, { roomId: await roomId('103') })).data.error).toContain('already admitted');

    const discharged = await client.call('DELETE', `patients/${ekta}/admission`);
    expect(discharged.data).toMatchObject({ careStatus: 'Discharged (Pending Bill Settlement)', dischargedAt: expect.any(String) });
    const { data: rooms } = await client.get('rooms');
    expect(rooms[0]).toMatchObject({ roomNumber: '101', status: 'AVAILABLE', occupiedBeds: 0 });
    expect((await client.call('DELETE', `patients/${ekta}/admission`)).data.error).toContain('not currently admitted');
  });
  it('gives the last bed to only one of two people admitted at once', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const room = await roomId('101');
    const ids = [await patientId('Ekta Tyagi'), await patientId('Santosh Raskar')];
    const replies = await Promise.all(ids.map((id) => client.post(`patients/${id}/admission`, { roomId: room })));
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 400]);
    const { data } = await client.get('patients');
    expect(data.filter((item: { careStatus: string }) => item.careStatus.startsWith('IPD'))).toHaveLength(1);
  });
  it('B7: shared rooms, holds and deletion follow the patients inside', async () => {
    const { client } = await demoHospital();
    const { data: room } = await client.post('rooms', newRoom('201', 2));
    expect(room.dailyRate).toBe(999.5);
    const { data: first } = await client.post('patients', newPatient('First'));
    const { data: second } = await client.post('patients', newPatient('Second'));
    const { data: woman } = await client.post('patients', newPatient('Third', 'FEMALE'));
    await client.post(`patients/${first.id}/admission`, { roomId: room.id });
    expect((await client.post(`patients/${woman.id}/admission`, { roomId: room.id })).data.error).toContain('Ward Sharing Rule');
    expect((await client.post(`patients/${second.id}/admission`, { roomId: room.id })).data.room.status).toBe('OCCUPIED');
    expect((await client.call('PATCH', `rooms/${room.id}`, { toggleStatus: true })).data.error).toContain('Discharge them');
    expect((await client.call('DELETE', `rooms/${room.id}`)).data.error).toContain('Discharge them');
    await client.call('DELETE', `patients/${first.id}/admission`);
    expect((await client.get('rooms')).data.find((item: { id: string }) => item.id === room.id)).toMatchObject({ status: 'AVAILABLE', occupiedBeds: 1, patientName: 'Second' });
  });
  it('rejects a duplicate room number', async () => {
    const { client } = await demoHospital();
    expect((await client.post('rooms', newRoom('101', 1))).data.error).toContain('already exists');
  });
});

describe('inpatient care', () => {
  it('reaches the kitchen and the therapist', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    const [, lunch, , dinner] = (await client.get('meal-times')).data;
    const order = (mealTimeId: string, directives: string) => client.post('meal-orders', { patientIds: [ekta], mealTimeId, dishId: '', directives, date: todayLocal() });
    const { data: [soup] } = await order(lunch.id, 'Soup');
    await order(dinner.id, 'Rice');
    await client.post(`patients/${ekta}/therapies`, { treatmentId: '', procedure: 'Nasya', price: 700, therapist: 'Anand' });
    await client.post(`patients/${ekta}/soap-notes`, { note: 'Better' });

    await client.call('PATCH', `meal-orders/${soup.id}`, { status: 'Delivered' });
    const { data: today } = await client.get(`meal-orders?date=${todayLocal()}`);
    expect(today.map((order: any) => [order.directives, order.status])).toEqual([['Soup', 'Delivered'], ['Rice', 'Ordered for Kitchen']]);
    expect((await client.get('meal-orders?date=2020-01-01')).data).toEqual([]);
    expect((await client.get('meal-orders?date=nonsense')).status).toBe(400);
    expect((await client.get('schedule')).data).toMatchObject([{ patientName: 'Ekta Tyagi', therapyName: 'Nasya' }]);
    expect((await client.get(`patients/${ekta}/care`)).data.soapNotes[0]).toMatchObject({ note: 'Better', physician: 'Dr. Vivek Tyagi' });
  });
  it('B3: schedules a protocol until it is completed', async () => {
    const { client, patientId } = await demoHospital();
    const { data } = await client.post('panchakarma', {
      patientId: await patientId('Ekta Tyagi'), therapyName: 'Shirodhara', stage: 'Main', therapistName: 'Anand',
      startDate: todayLocal(), totalDays: '1', notes: '',
    });
    expect((await client.get('schedule')).data).toHaveLength(1);
    expect((await client.call('PATCH', `panchakarma/${data.id}`, { dayCompleted: true })).data.status).toBe('COMPLETED');
    expect((await client.get('schedule')).data).toEqual([]);
  });
});

it('a therapy takes its price and GST from the price list, and keeps them', async () => {
  const [{ client, patientId }, other] = [await demoHospital(), await demoHospital()];
  const ekta = await patientId('Ekta Tyagi');
  const spa = { treatmentName: 'Spa', category: 'Therapy', price: '1000', duration: '', description: '', gstRate: 18, sacCode: '9997' };
  const { data: treatment } = await client.post('treatments', spa);
  const add = (more: object) => client.post(`patients/${ekta}/therapies`, { treatmentId: treatment.id, therapist: 'Anand', ...more });
  // A price sent along is ignored: the list decides.
  expect((await add({ procedure: 'Cheap', price: 1 })).data).toMatchObject({ procedure: 'Spa', price: '1000', gstRate: 18 });
  await client.call('DELETE', `treatments/${treatment.id}`);
  const [option] = (await client.get(`patients/${ekta}/billable`)).data.options;
  expect(option).toMatchObject({ name: 'Spa', rate: 1000, gstRate: 18, sacCode: '9997' });

  expect((await add({ treatmentId: '', procedure: 'Vamana', price: 2500.5 })).data).toMatchObject({ procedure: 'Vamana', price: '2500.5', gstRate: 0 });
  expect((await add({ treatmentId: '', procedure: ' ', price: 5 })).status).toBe(400);
  expect((await add({ treatmentId: '', procedure: 'X', price: -5 })).status).toBe(400);
  const theirs = (await other.client.get('treatments')).data[0].id;
  expect((await add({ treatmentId: theirs })).status).toBe(404);
});

describe('billing', () => {
  it('B2, B4, B11: settles a discharge once and bills each therapy once', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    const treatment = (await client.get('treatments')).data.find((item: any) => item.treatmentName === 'Shirodhara');
    const shirodhara = { treatmentId: treatment.id, therapist: 'Anand' };
    const { data: therapy } = await client.post(`patients/${ekta}/therapies`, shirodhara);
    await client.post(`patients/${ekta}/therapies`, shirodhara);
    await client.call('DELETE', `patients/${ekta}/admission`);
    const { data: billable } = await client.get(`patients/${ekta}/billable`);
    expect(billable.options).toHaveLength(2);

    const input = { patientId: ekta, patientName: '', items: [{ description: 'Shirodhara', amount: 1500.55, therapyId: therapy.id }], paymentMode: 'Cash' };
    const { data } = await client.post('invoices', input);
    expect(data).toMatchObject({ settled: true, invoice: { invoiceNo: expect.stringMatching(/-003$/), amount: 1500.55, date: todayLocal() } });
    expect((await client.get(`patients/${ekta}`)).data.careStatus).toBe('Discharged (Bill Settled)');
    // Only the therapy on the invoice is billed, not the other one with the same name.
    const { data: left } = await client.get(`patients/${ekta}/billable`);
    expect(left.options).toMatchObject([{ name: 'Shirodhara' }]);
    expect(left.options[0].therapyId).not.toBe(therapy.id);
    // The same therapy can't go on a second invoice, even if someone else had the form open.
    expect((await client.post('invoices', input)).status).toBe(409);
    expect((await client.get('invoices')).data).toHaveLength(3);
  });
  it('saves nothing when part of a request fails', async () => {
    const { client, hospitalId } = await demoHospital();
    const reply = await client.post('invoices', { patientId: 'missing', patientName: 'A', items: [{ description: 'x', amount: 5 }], paymentMode: 'Cash' });
    expect(reply.status).toBe(404);
    expect(await prisma.invoice.count({ where: { hospitalId } })).toBe(2);
  });
});

it('stock changes made at the same moment all count', async () => {
  const { client } = await demoHospital();
  const { data } = await client.get('inventory');
  const oil = data.find((item: { name: string }) => item.name === 'Mahanarayana Taila');
  await Promise.all(Array.from({ length: 5 }, () => client.call('PATCH', `inventory/${oil.id}`, { delta: 10 })));
  expect((await client.get('inventory')).data.find((item: { id: string }) => item.id === oil.id).stockQuantity).toBe(100);
});

it('settings keep the logo and the hospital’s name in step', async () => {
  const { client, hospitalId } = await demoHospital();
  await prisma.hospital.update({ where: { id: hospitalId }, data: { logoBase64: 'data:x' } });
  const { data } = await client.get('settings');
  await client.call('PUT', 'settings', { ...data, hospitalName: ' Renamed ' });
  expect((await client.get('settings')).data).toMatchObject({ hospitalName: 'Renamed', logoBase64: 'data:x' });
  expect(await client.call('PUT', 'settings', { ...data, phone: '' })).toMatchObject({ status: 400 });
});

it('GST is charged on the discounted price, kept with the bill, and left out of income', async () => {
  const { client } = await demoHospital();
  const items = [{ description: 'Spa', amount: 1000, gstRate: 18, sacCode: '9997' }, { description: 'Consultation', amount: 1000 }];
  const { data } = await client.post('invoices', { patientName: 'A', items, discount: 200, paymentMode: 'Cash' });
  expect(data.invoice).toMatchObject({ discount: 200, taxAmount: 162, amount: 1962, items: [{ taxable: 900, tax: 162, sacCode: '9997' }, { taxable: 900, tax: 0 }] });
  expect((await client.get('income')).data[0]).toMatchObject({ amount: 1800 });
  expect((await client.post('invoices', { patientName: 'A', items, discount: 2000, paymentMode: 'Cash' })).data.error).toContain('discount');
});
