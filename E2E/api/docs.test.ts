import { Validator } from '@seriousme/openapi-schema-validator';
import { readdirSync, readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/openapi/route';
import { todayLocal } from '@/lib/dates';
import { openApiDocument } from '@/lib/server/openapi/document';
import { endpoints } from '@/lib/server/openapi/endpoints';
import { demoHospital } from './client';

const API = 'apps/web/app/api';

it('documents every route, and nothing that does not exist', () => {
  const real = readdirSync(API, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('route.ts') && file !== 'openapi/route.ts')
    .flatMap((file) =>
      [...readFileSync(`${API}/${file}`, 'utf8').matchAll(/export const (GET|POST|PUT|PATCH|DELETE) =/g)].map(
        ([, method]) => `${method} /${file.replace('/route.ts', '').replace('[id]', '{id}')}`
      )
    );
  expect(endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()).toEqual(real.sort());
});

describe('the OpenAPI file', () => {
  const document = openApiDocument() as any;
  it('is valid', async () => expect(await new Validator().validate(document)).toMatchObject({ valid: true }));
  it('has unique operation names, and only links to schemas that exist', () => {
    const ids = Object.values<any>(document.paths).flatMap((path) => Object.values<any>(path).map((operation) => operation.operationId));
    expect(new Set(ids).size).toBe(endpoints.length);
    const links = [...JSON.stringify(document).matchAll(/#\/components\/schemas\/(\w+)/g)].map(([, name]) => name);
    expect([...new Set(links)].filter((name) => !document.components.schemas[name])).toEqual([]);
    expect(JSON.stringify(document)).not.toContain('$defs');
  });
  it('shows the same rules the API checks', () => {
    const body = document.paths['/patients'].post.requestBody.content['application/json'].schema;
    expect(body.required.sort()).toEqual(['fullName', 'gender', 'phone']);
    expect(body.properties.gender.enum).toEqual(['MALE', 'FEMALE', 'OTHER']);
  });
  it('never describes a PIN in a reply', () => {
    for (const path of Object.values<any>(document.paths)) {
      for (const operation of Object.values<any>(path)) expect(JSON.stringify(operation.responses)).not.toMatch(/"pin(Hash)?"/i);
    }
  });
});

describe('who can see it once online', () => {
  afterEach(() => vi.unstubAllEnvs());
  const open = async (cookie = '') => {
    vi.stubEnv('NODE_ENV', 'production');
    return (await GET(new NextRequest('http://localhost/api/openapi', { headers: { cookie } }), { params: Promise.resolve({}) })).status;
  };
  it('not visitors', async () => expect(await open()).toBe(401));
  it('not other staff', async () => expect(await open((await demoHospital('Anand')).client.cookie)).toBe(403));
  it('doctors and administrators', async () => expect(await open((await demoHospital()).client.cookie)).toBe(200));
});

// The other test files cover the rest. The client checks each reply against its documentation.
it('replies match their documentation for the routes no other test calls', async () => {
  const { client, patientId } = await demoHospital();
  const patient = await patientId('Ekta Tyagi');
  const visit = { patientId: '', treatmentId: '', appointmentType: 'OPD', date: todayLocal(), startTime: '10:00', endTime: '10:30', staffId: '', place: 'NONE', therapyRoomId: '', notes: '' };
  const { data: booking } = await client.post('appointments', { ...visit, patientId: patient });
  await client.post('appointments', visit);
  expect((await client.call('PATCH', `appointments/${booking.id}`, { status: 'COMPLETED' })).status).toBe(200);
  expect((await client.get('appointments')).data).toHaveLength(2);
  const medicine = { id: '1', medicineName: 'Triphala', dosageForm: 'Vati', dosage: '1', timing: '', durationDays: 5 };
  await client.post('prescriptions', { patientId: patient, doctorName: 'V', diagnosis: 'D', instructions: '', medications: [medicine] });
  expect((await client.get('prescriptions')).data).toHaveLength(1);
  const { data: treatment } = await client.post('treatments', { treatmentName: 'T', category: 'C', price: '5', duration: '', description: '', gstRate: 18, sacCode: '9993' });
  expect((await client.call('DELETE', `treatments/${treatment.id}`)).status).toBe(200);
  await client.get('treatments');
  await client.post('inventory', { name: 'N', category: 'C', unit: 'U', stockQuantity: '1', unitPrice: '1', reorderLevel: '1', batchNumber: 'B', expiryDate: '' });
  const consultation = { bp: '', temperature: '', pulse: '', weight: '', respRate: '', complaints: 'C', historyOfPresentIllness: '', naadiPariksha: '', prakriti: '', agni: '', diagnosis: 'D', pathyaFollow: '', attendingPhysician: 'V', prescriptions: [] };
  await client.post(`patients/${patient}/consultations`, consultation);
  expect((await client.get(`patients/${patient}/consultations`)).data).toHaveLength(1);
  const { data: insurer } = await client.post('insurers', { name: 'I', email: '', phone: '', followUpDays: 7 });
  expect((await client.call('PATCH', `insurers/${insurer.id}`, { name: 'J', email: '', phone: '', followUpDays: 3 })).data.name).toBe('J');
  await client.get('insurers');
  await client.get('panchakarma');
  const { data: member } = await client.post('staff', { staffName: 'S', roleType: 'Therapist', credentials: 'C', department: '', phone: '', pin: '483920' });
  expect(member.staffName).toBe('S');
  expect((await client.get('hospitals')).status).toBe(200);
  expect((await client.get('health')).data).toEqual({ ok: true });
});
