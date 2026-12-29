import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { issueLicense } from '@/features/license/server';
import { BACKUP_TABLES, decryptBackup, encryptBackup, SKIPPED_TABLES } from '@/lib/server/backup';
import { todayLocal } from '@/lib/dates';
import { databaseUrl, prisma } from '@/lib/server/db';
import { createDemoHospital } from '@/lib/server/seed';
import { Client, demoHospital } from './client';

afterEach(() => vi.unstubAllEnvs());
const GOOD_PIN = '483920';
const NEW_PATIENT = { fullName: 'Asha', phone: '1', gender: 'FEMALE' };

describe('guessing PINs', () => {
  it('locks the person after 5 wrong ones, even for the right PIN, until an administrator helps', async () => {
    const { client, hospitalId } = await demoHospital();
    const thief = new Client();
    for (let attempt = 0; attempt < 5; attempt++) expect((await thief.signIn(hospitalId, 'Anand', '0000')).status).toBe(401);
    expect((await thief.signIn(hospitalId, 'Anand', '1234')).status).toBe(429);
    const anand = (await client.get('staff')).data.find((item: any) => item.staffName === 'Anand');
    expect(anand.isLocked).toBe(true);
    await client.call('PATCH', `staff/${anand.id}`, { pin: GOOD_PIN });
    expect((await thief.signIn(hospitalId, 'Anand', GOOD_PIN)).status).toBe(200);
  });
  it('counts guesses sent at the same moment', async () => {
    const { hospitalId } = await demoHospital();
    const replies = await Promise.all(Array.from({ length: 12 }, () => new Client().signIn(hospitalId, 'Anand', '0000')));
    expect(replies.filter((reply) => reply.status === 401)).toHaveLength(5);
  });
  it('starts counting again after a correct PIN', async () => {
    const { hospitalId } = await demoHospital();
    const person = new Client();
    for (let round = 0; round < 2; round++) {
      for (let attempt = 0; attempt < 4; attempt++) await person.signIn(hospitalId, 'Anand', '0000');
      expect((await person.signIn(hospitalId, 'Anand')).status).toBe(200);
    }
  });
  it('stops one address that tries many people', async () => {
    const { hospitalId } = await demoHospital();
    const thief = new Client();
    // Only the last address counts: the thief can invent the others.
    const from = `10.0.0.${Date.now()}`;
    const statuses = [];
    for (let attempt = 0; attempt < 32; attempt++) {
      thief.headers = { 'x-forwarded-for': `${attempt}, ${from}`, 'x-real-ip': `${attempt}` };
      statuses.push((await thief.post('session', { hospitalId, staffId: `nobody-${attempt}`, pin: '0000' })).status);
    }
    expect(statuses.slice(0, 30).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(30)).toEqual([429, 429]);
  });
});

it('a busy hospital sharing one address is never refused', async () => {
  const { hospitalId } = await demoHospital();
  const person = new Client();
  person.headers = { 'x-forwarded-for': `10.0.1.${Date.now()}` };
  for (let index = 0; index < 35; index++) expect((await person.signIn(hospitalId, 'Anand')).status).toBe(200);
});

describe('PINs', () => {
  it('chosen by someone else must be changed before anything else works', async () => {
    const { client, hospitalId } = await demoHospital();
    const person = { staffName: 'Sunita', roleType: 'Doctor / Physician', credentials: 'BAMS', department: '', phone: '' };
    expect((await client.post('staff', { ...person, pin: '123456' })).data.error).toContain('easy to guess');
    await client.post('staff', { ...person, pin: GOOD_PIN });
    const sunita = new Client();
    await sunita.signIn(hospitalId, 'Sunita', GOOD_PIN);
    expect((await sunita.get('session')).data.mustChangePin).toBe(true);
    expect((await sunita.get('patients')).status).toBe(403);
    expect((await sunita.post('patients', NEW_PATIENT)).status).toBe(403);
    expect((await sunita.post('session/pin', { current: 'wrong', next: '730184' })).status).toBe(400);
    expect((await sunita.post('session/pin', { current: GOOD_PIN, next: GOOD_PIN })).data.error).toContain('have not been using');
    expect((await sunita.post('session/pin', { current: GOOD_PIN, next: '730184' })).status).toBe(200);
    expect((await sunita.get('patients')).status).toBe(200);
  });
  it('changing one signs out every other device', async () => {
    const { client, hospitalId } = await demoHospital();
    const other = new Client();
    await other.signIn(hospitalId, 'Vivek');
    await client.post('session/pin', { current: '1234', next: GOOD_PIN });
    expect((await client.get('patients')).status).toBe(200);
    expect((await other.get('patients')).status).toBe(401);
  });
  it('removing someone ends their session at once', async () => {
    const { client, hospitalId } = await demoHospital();
    const anand = new Client();
    await anand.signIn(hospitalId, 'Anand');
    const { id } = (await anand.get('session')).data.user;
    await client.call('DELETE', `staff/${id}`);
    expect((await anand.get('patients')).status).toBe(401);
  });
});

describe('requests', () => {
  it('from another website are refused', async () => {
    const { client } = await demoHospital();
    for (const headers of [{ origin: 'https://evil.example' }, { origin: 'null' }, { 'sec-fetch-site': 'cross-site' }] as Record<string, string>[]) {
      client.headers = { host: 'localhost', ...headers };
      expect((await client.post('patients', NEW_PATIENT)).status).toBe(403);
    }
    client.headers = { host: 'localhost', origin: 'http://localhost' };
    expect((await client.post('patients', NEW_PATIENT)).status).toBe(200);
  });
  it('that are too large or not JSON are refused', async () => {
    const { client } = await demoHospital();
    expect((await client.post('patients', { ...NEW_PATIENT, fullName: 'x'.repeat(1_100_000) })).status).toBe(413);
    expect((await client.post('patients', { ...NEW_PATIENT, fullName: 'x'.repeat(6000) })).status).toBe(400);
  });
  it('text that looks like code is only text', async () => {
    const { client } = await demoHospital();
    const fullName = `Robert'); DROP TABLE "Patient";-- <script>alert(1)</script>`;
    const { data } = await client.post('patients', { ...NEW_PATIENT, fullName });
    expect((await client.get(`patients/${data.id}`)).data.fullName).toBe(fullName);
    expect((await client.get(`patients/${encodeURIComponent(`' OR '1'='1`)}`)).status).toBe(404);
  });
});

it('hospitals are not listed online, only found by their code', async () => {
  const { client, hospitalId } = await demoHospital();
  const { code } = (await client.get('settings')).data;
  vi.stubEnv('NODE_ENV', 'production');
  const visitor = new Client();
  expect((await visitor.get('hospitals')).data).toEqual([]);
  expect((await visitor.get('hospitals?code=WRONG')).data).toEqual([]);
  expect((await visitor.get(`hospitals?code=${code.toLowerCase()}`)).data).toMatchObject([{ id: hospitalId }]);
  await expect(createDemoHospital(prisma, 'never')).rejects.toThrow('live system');
});

it('the demo PIN never opens a live system, and a good one does', async () => {
  const { client, hospitalId } = await demoHospital();
  const { id } = (await client.get('staff')).data.find((item: any) => item.staffName === 'Anand');
  vi.stubEnv('NODE_ENV', 'production');
  const visitor = new Client();
  expect((await visitor.signIn(hospitalId, 'Anand')).status).toBe(403);
  expect((await visitor.get('session')).data).toBeNull();
  await client.call('PATCH', `staff/${id}`, { pin: GOOD_PIN });
  expect((await visitor.signIn(hospitalId, 'Anand', GOOD_PIN)).status).toBe(200);
});

it('on Vercel each copy takes few connections, unless told otherwise', () => {
  const address = 'postgres://u:p%40x@db.example:5432/d?sslmode=require';
  expect(databaseUrl({ DATABASE_URL: address })).toBe(address);
  expect(databaseUrl({ DATABASE_URL: address, VERCEL: '1' })).toBe(`${address}&connection_limit=2&pool_timeout=20`);
  expect(databaseUrl({ DATABASE_URL: `${address}&connection_limit=1`, VERCEL: '1' })).toContain('connection_limit=1&');
});

it('viewing rights are not changing rights', async () => {
  const { client } = await demoHospital('Anand'); // may view billing, but not change it
  expect((await client.get('invoices')).status).toBe(200);
  const bill = { patientName: 'A', items: [{ description: 'x', amount: 5 }], paymentMode: 'Cash' };
  expect((await client.post('invoices', bill)).status).toBe(403);
  expect((await client.post('claims', { patientId: 'x', estimate: 1, insurerRef: '' })).status).toBe(403);
  expect((await client.call('PUT', 'settings', {})).status).toBe(403);
  expect((await client.post('hospitals', {})).status).toBe(403);
  expect((await client.get('audit')).status).toBe(403);
  expect((await client.post('prescriptions', {})).status).toBe(403);
});

describe('the activity log', () => {
  it('records views, changes, sign-ins and refusals, but never a PIN', async () => {
    const { client, hospitalId, patientId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    await client.get(`patients/${ekta}`);
    await client.get(`patients/${ekta}/consultations`);
    await client.post('patients', NEW_PATIENT);
    const anand = new Client();
    await anand.signIn(hospitalId, 'Anand', '9999');
    await anand.signIn(hospitalId, 'Anand');
    await anand.post('rooms', {});
    const person = { staffName: 'S', roleType: 'Therapist', credentials: 'C', department: '', phone: '', pin: GOOD_PIN };
    await client.post('staff', person);

    const { data } = await client.get('audit');
    const lines = data.entries.map((entry: any) => `${entry.kind} ${entry.staffName}: ${entry.summary} ${entry.patientName ?? ''}`.trim());
    expect(lines).toEqual([
      'CHANGE Dr. Vivek Tyagi: Add a member of staff',
      'DENIED Anand: Add a room',
      'SIGN_IN Anand: Signed in',
      'SIGN_IN_FAILED Anand: Wrong PIN',
      'CHANGE Dr. Vivek Tyagi: Register a patient Asha',
      'VIEW Dr. Vivek Tyagi: Viewed the patient record Ekta Tyagi', // two requests, one view
      'SIGN_IN Dr. Vivek Tyagi: Signed in',
    ]);
    // As a whole value: the digits alone can turn up inside an ID by chance.
    expect(JSON.stringify(data)).not.toMatch(new RegExp(`"(${GOOD_PIN}|1234|9999)"`));
    expect((await client.get(`audit?patientId=${ekta}`)).data.entries).toHaveLength(1);
    expect((await client.get('audit?kind=DENIED')).data.entries).toHaveLength(1);
    expect((await client.get('audit?date=2020-01-01')).data.entries).toEqual([]);
  });
  it('names the patient when only a meal is updated', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    const [time] = (await client.get('meal-times')).data;
    const { data: [meal] } = await client.post('meal-orders', { patientIds: [ekta], mealTimeId: time.id, dishId: '', directives: 'Soup', date: todayLocal() });
    expect((await client.call('PATCH', `meal-orders/${meal.id}`, { status: 'Delivered' })).status).toBe(200);
    const { data } = await client.get(`audit?patientId=${ekta}&kind=CHANGE`);
    expect(data.entries).toHaveLength(3);
  });
  it('leaves nothing behind for a change that failed', async () => {
    const { client } = await demoHospital();
    await client.post('patients', { ...NEW_PATIENT, fullName: '' });
    expect((await client.get('audit?kind=CHANGE')).data.entries).toEqual([]);
  });
  it('gives older pages without gaps', async () => {
    const { client, hospitalId } = await demoHospital();
    const start = Date.now() - 1_000_000;
    await prisma.auditEntry.createMany({
      data: Array.from({ length: 120 }, (_, index) => ({ hospitalId, kind: 'CHANGE' as const, summary: `#${index}`, staffName: 'x', createdAt: new Date(start - index * 1000) })),
    });
    const seen: string[] = [];
    let before = '';
    do {
      const { data } = await client.get(`audit?kind=CHANGE${before && `&before=${before}`}`);
      seen.push(...data.entries.map((entry: any) => entry.summary));
      before = data.next;
    } while (before);
    expect(seen).toEqual(Array.from({ length: 120 }, (_, index) => `#${index}`));
  });
  it('cannot be changed or deleted, even directly in the database', async () => {
    const { hospitalId } = await demoHospital();
    const where = { hospitalId };
    await expect(prisma.auditEntry.updateMany({ where, data: { summary: 'x' } })).rejects.toThrow('cannot be changed');
    await expect(prisma.auditEntry.deleteMany({ where })).rejects.toThrow('cannot be changed');
    expect(await prisma.auditEntry.count({ where })).toBe(1);
  });
});

it('an ended license allows reading and a new key, but no other change', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const seller = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
  vi.stubEnv('LICENSE_PUBLIC_KEY', publicKey.export({ format: 'der', type: 'spki' }).toString('base64'));
  const { client, hospitalId } = await demoHospital();
  await prisma.hospital.update({ where: { id: hospitalId }, data: { licenseKey: issueLicense({ hospitalId, tier: 'STARTER', expires: '2020-01-01' }, seller) } });
  expect((await client.get('patients')).status).toBe(200);
  expect((await client.post('patients', NEW_PATIENT)).data.error).toContain('read-only');
  expect((await client.call('PUT', 'license', { licenseKey: 'made-up' })).status).toBe(400);
  expect((await client.call('PUT', 'license', { licenseKey: issueLicense({ hospitalId, tier: 'STARTER', expires: '2099-01-01' }, seller) })).status).toBe(200);
  expect((await client.post('patients', NEW_PATIENT)).status).toBe(200);
});

describe('backups', () => {
  const key = 'ab'.repeat(32);
  it('include every table', () =>
    expect([...BACKUP_TABLES, ...SKIPPED_TABLES].sort()).toEqual(Prisma.dmmf.datamodel.models.map((model) => model.name).sort()));
  it('cannot be opened with another key, or after a change', () => {
    const file = encryptBackup({ madeAt: 'now', tables: { Patient: [{ fullName: 'Secret Name' }] } }, key);
    expect(file.toString('latin1')).not.toContain('Secret');
    expect(decryptBackup(file, key).tables.Patient).toEqual([{ fullName: 'Secret Name' }]);
    expect(() => decryptBackup(file, 'cd'.repeat(32))).toThrow('wrong, or the file is damaged');
    const changed = Buffer.from(file);
    changed[changed.length - 1] ^= 1;
    expect(() => decryptBackup(changed, key)).toThrow('damaged');
    expect(() => encryptBackup({ madeAt: '', tables: {} }, 'short')).toThrow('BACKUP_KEY');
  });
  it('restore into a new database exactly as they were', async () => {
    const { client, patientId, roomId } = await demoHospital();
    const ekta = await patientId('Ekta Tyagi');
    await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
    await client.post(`patients/${ekta}/therapies`, { treatmentId: '', procedure: 'Nasya', price: 700, therapist: 'Anand' });
    const folder = mkdtempSync(join(tmpdir(), 'hms-backup-'));
    const run = (...args: string[]) =>
      execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', '--tsconfig', 'apps/web/tsconfig.json', 'apps/web/scripts/backup.ts', ...args], {
        env: { ...process.env, BACKUP_KEY: key, BACKUP_DIR: folder }, encoding: 'utf8', stdio: 'pipe',
      });
    try {
      run('create');
      const [name] = readdirSync(folder);
      const file = join(folder, name);
      expect(execFileSync(process.execPath, ['../../node_modules/tsx/dist/cli.mjs', 'scripts/backup.ts', 'check', file], {
        cwd: 'apps/web', env: { ...process.env, BACKUP_KEY: key }, encoding: 'utf8', stdio: 'pipe',
      })).toContain('were restored and match');
      expect(() => run('restore', file)).toThrow('not empty');
      writeFileSync(file, readFileSync(file).subarray(0, 100));
      expect(() => run('restore', file)).toThrow('damaged');
    } finally {
      rmSync(folder, { recursive: true });
    }
  }, 60_000);
});
