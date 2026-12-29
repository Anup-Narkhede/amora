import { describe, expect, it } from 'vitest';
import { licenseSignature } from '@/features/license/logic';
import { prisma } from '@/lib/server/db';
import { Client, demoHospital } from './client';

describe('sign-in', () => {
  it('rejects a wrong PIN and keeps the user out', async () => {
    const { hospitalId } = await demoHospital();
    const visitor = new Client();
    expect(await visitor.signIn(hospitalId, 'Vivek', '9999')).toMatchObject({ status: 401 });
    expect((await visitor.get('session')).data).toBeNull();
    expect((await visitor.get('patients')).status).toBe(401);
  });
  it('signs in, then out', async () => {
    const { client } = await demoHospital();
    expect((await client.get('session')).data.user.staffName).toBe('Dr. Vivek Tyagi');
    await client.call('DELETE', 'session');
    expect((await client.get('patients')).status).toBe(401);
  });
  it('rejects a changed session cookie', async () => {
    const { client } = await demoHospital();
    const [payload, signature] = client.cookie.split('.');
    client.cookie = `${payload}x.${signature}`;
    expect((await client.get('session')).data).toBeNull();
  });
  it('never sends PINs', async () => {
    const { client, hospitalId } = await demoHospital();
    for (const path of ['staff', 'session', `hospitals/${hospitalId}/staff`]) {
      expect(JSON.stringify((await client.get(path)).data)).not.toMatch(/pin/i);
    }
  });
});

describe('hospitals', () => {
  it('cannot see or change each other’s records', async () => {
    const first = await demoHospital();
    const second = await demoHospital();
    const patientId = await first.patientId('Ekta Tyagi');
    const roomId = await first.roomId('101');
    const { client } = second;
    expect((await client.get(`patients/${patientId}`)).status).toBe(404);
    expect((await client.get(`patients/${patientId}/care`)).status).toBe(404);
    expect((await client.post(`patients/${patientId}/admission`, { roomId })).status).toBe(404);
    expect((await client.call('DELETE', `rooms/${roomId}`)).status).toBe(404);
    // Its own patient can't go into the other hospital's room either.
    expect((await client.post('patients/UHID-2026-0001/admission', { roomId })).status).toBe(404);
  });
  it('a new one starts empty with an administrator', async () => {
    const { client } = await demoHospital();
    const { data } = await client.post('hospitals', { name: 'Apex', city: '', phone: '', address: '' });
    const admin = new Client();
    expect((await admin.signIn(data.id, 'Facility Admin')).status).toBe(200);
    expect((await admin.get('patients')).data).toEqual([]);
    expect((await admin.get('settings')).data).toMatchObject({ hospitalName: 'Apex', gstin: '' });
    await prisma.hospital.delete({ where: { id: data.id } });
  });
});

describe('permissions', () => {
  it('limits a therapist to what the matrix allows', async () => {
    const { client } = await demoHospital('Anand');
    expect((await client.get('rooms')).status).toBe(200);
    expect((await client.post('rooms', { roomNumber: '9', roomType: 'x', dailyRate: 1, bedCapacity: 1 })).status).toBe(403);
    expect((await client.post('patients/UHID-2026-0001/soap-notes', { note: 'x' })).status).toBe(403);
    expect((await client.post('patients/UHID-2026-0001/vitals', { bp: '120/80', temp: '', pulse: '', spo2: '' })).status).toBe(200);
  });
  it('apply to an open session as soon as they change', async () => {
    const { client, hospitalId } = await demoHospital();
    const therapist = new Client();
    await therapist.signIn(hospitalId, 'Anand');
    const { data } = await client.get('staff');
    const anand = data.find((item: { staffName: string }) => item.staffName === 'Anand');
    const permissions = { ...anand.permissions, rooms: { view: true, edit: true } };
    expect((await client.call('PATCH', `staff/${anand.id}`, { permissions })).status).toBe(200);
    expect((await therapist.post('rooms', { roomNumber: '9', roomType: 'x', dailyRate: 1, bedCapacity: 1 })).status).toBe(200);
  });
});

it('the last doctor or administrator cannot be removed', async () => {
  const { client } = await demoHospital();
  const { data } = await client.get('staff');
  const doctors = data.filter((item: { roleType: string }) => item.roleType.startsWith('Doctor'));
  const me = (await client.get('session')).data.user.id;
  const [other] = doctors.filter((item: { id: string }) => item.id !== me);
  expect((await client.call('DELETE', `staff/${other.id}`)).status).toBe(200);
  expect(await client.call('DELETE', `staff/${me}`)).toMatchObject({ status: 400, data: { error: expect.stringContaining('last doctor') } });
});

it('an expired license allows reading but not saving', async () => {
  const { client, hospitalId } = await demoHospital();
  const licenseKey = `HMS-STARTER-20200101-X-${licenseSignature('STARTER', '20200101', 'X')}`;
  await prisma.hospital.update({ where: { id: hospitalId }, data: { licenseKey } });
  expect((await client.get('patients')).status).toBe(200);
  expect(await client.post('patients', { fullName: 'A', phone: '1', gender: 'MALE' })).toMatchObject({ status: 403, data: { error: expect.stringContaining('read-only') } });
});
