import { expect, it } from 'vitest';
import { Client, demoHospital } from './client';

const BLANK = { bp: '', temp: '', pulse: '', spo2: '', weight: '', respRate: '' };
const NEW = { fullName: 'Asha', phone: '1', gender: 'FEMALE' };

it('readings can be taken while registering, and none are made up', async () => {
  const { client } = await demoHospital();
  const { data: patient } = await client.post('patients', { ...NEW, vitals: { ...BLANK, bp: '118/76', weight: '58' } });
  expect((await client.get(`patients/${patient.id}/vitals`)).data).toMatchObject([
    { bp: '118/76 mmHg', weight: '58 kg', pulse: 'Not measured', respRate: 'Not measured', nurse: 'Dr. Vivek Tyagi' },
  ]);
  const { data: second } = await client.post('patients', { ...NEW, vitals: BLANK });
  const { data: third } = await client.post('patients', NEW);
  for (const { id } of [second, third]) expect((await client.get(`patients/${id}/vitals`)).data).toEqual([]);
});

it('readings taken on admission are saved with it, or not at all', async () => {
  const { client, patientId, roomId } = await demoHospital();
  const [ekta, santosh] = [await patientId('Ekta Tyagi'), await patientId('Santosh Raskar')];
  const vitals = { ...BLANK, bp: '130/85', pulse: '88' };
  const room = await roomId('101');
  expect((await client.post(`patients/${ekta}/admission`, { roomId: room, vitals })).status).toBe(200);
  expect((await client.get(`patients/${ekta}/care`)).data.vitals).toMatchObject([{ bp: '130/85 mmHg', pulse: '88 bpm' }]);
  // The room is full now: neither the admission nor the readings are saved.
  expect((await client.post(`patients/${santosh}/admission`, { roomId: room, vitals })).status).toBe(400);
  expect((await client.get(`patients/${santosh}/vitals`)).data).toEqual([]);
});

it('reception can record an outpatient’s readings, and others only with permission', async () => {
  const { client, hospitalId, patientId } = await demoHospital();
  const ekta = await patientId('Ekta Tyagi');
  const priya = new Client();
  await priya.signIn(hospitalId, 'Priya');
  const member = (await client.get('staff')).data.find((item: any) => item.staffName === 'Priya Sharma');
  const set = (opd: object, ipd: object) => client.call('PATCH', `staff/${member.id}`, { permissions: { ...member.permissions, opd, ipd } });
  const [none, view, edit] = [{ view: false, edit: false }, { view: true, edit: false }, { view: true, edit: true }];
  const tryBoth = async () => [(await priya.get(`patients/${ekta}/vitals`)).status, (await priya.post(`patients/${ekta}/vitals`, { ...BLANK, bp: '120/80' })).status];
  await set(edit, none);
  expect(await tryBoth()).toEqual([200, 200]);
  await set(view, none);
  expect(await tryBoth()).toEqual([200, 403]);
  await set(none, none);
  expect(await tryBoth()).toEqual([403, 403]);
});

it('another hospital’s patient cannot be read or measured', async () => {
  const [one, two] = [await demoHospital(), await demoHospital()];
  const theirs = await one.patientId('Ekta Tyagi');
  expect((await two.client.get(`patients/${theirs}/vitals`)).status).toBe(404);
  expect((await two.client.post(`patients/${theirs}/vitals`, { ...BLANK, bp: '1/1' })).status).toBe(404);
});
