import { describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '@/lib/dates';
import { prisma } from '@/lib/server/db';
import { Client, demoHospital } from './client';

const TODAY = todayLocal();

/** A hospital with one patient admitted, and a short way to order. */
async function ward() {
  const hospital = await demoHospital();
  const { client, patientId, roomId } = hospital;
  const [ekta, santosh] = [await patientId('Ekta Tyagi'), await patientId('Santosh Raskar')];
  await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
  const times = (await client.get('meal-times')).data;
  const dishes = async () => (await client.get('dishes')).data;
  const dish = async (name: string) => (await dishes()).find((item: any) => item.name === name);
  const [breakfast, lunch, soup, dinner] = times.map((time: any) => time.id);
  const yusha = await dish('Mung Yusha'); // evening soup and dinner
  const order = (more: object = {}) => client.post('meal-orders', { patientIds: [ekta], mealTimeId: dinner, dishId: yusha.id, date: TODAY, ...more });
  const kitchen = async (date = TODAY) => (await client.get(`meal-orders?date=${date}`)).data;
  return { ...hospital, ekta, santosh, times, breakfast, lunch, soup, dinner, dish, yusha, order, kitchen, admitSantosh: async () => client.post(`patients/${santosh}/admission`, { roomId: await roomId('103') }) };
}

describe('dishes', () => {
  it('a new one can be assigned at once, and keeps its name in past orders', async () => {
    const { client, order, kitchen, lunch } = await ward();
    const { data: dish } = await client.post('dishes', { name: ' Peya ', mealTimeIds: [], tags: 'No salt', allergens: 'milk' });
    expect((await order({ dishId: dish.id, mealTimeId: lunch, note: 'Half' })).status).toBe(200);
    await client.call('PATCH', `dishes/${dish.id}`, { name: 'Peya (new)', mealTimeIds: [], tags: '', allergens: '' });
    const before = { directives: 'Peya', details: 'No salt. Contains milk', note: 'Half', patientName: 'Ekta Tyagi' };
    expect(await kitchen()).toMatchObject([before]);
    await client.call('DELETE', `dishes/${dish.id}`);
    expect(await kitchen()).toMatchObject([before]);
  });
  it('cannot be assigned when switched off or not for that meal', async () => {
    const { client, order, yusha, breakfast, kitchen } = await ward();
    expect((await order({ mealTimeId: breakfast })).data.error).toContain("isn't served");
    expect((await client.call('PATCH', `dishes/${yusha.id}`, { isAvailable: false })).data.isAvailable).toBe(false);
    expect((await order()).data.error).toContain('switched off');
    await client.call('PATCH', `dishes/${yusha.id}`, { isAvailable: true });
    expect((await order()).status).toBe(200);
    expect(await kitchen()).toHaveLength(1);
  });
  it('and meal times never reach another hospital', async () => {
    const [one, two] = [await ward(), await ward()];
    expect((await two.order({ dishId: one.yusha.id })).status).toBe(404);
    expect((await two.order({ mealTimeId: one.dinner })).status).toBe(404);
    expect((await two.order({ patientIds: [two.ekta, one.ekta] })).status).toBe(404);
    expect((await two.client.call('PATCH', `dishes/${one.yusha.id}`, { isAvailable: false })).status).toBe(404);
    expect((await two.client.call('DELETE', `dishes/${one.yusha.id}`)).status).toBe(404);
    expect((await two.client.call('DELETE', `meal-times/${one.dinner}`)).status).toBe(404);
    expect(await two.kitchen()).toEqual([]);
  });
});

describe('ordering for several patients', () => {
  it('makes one order each, recorded for each patient', async () => {
    const { client, order, kitchen, ekta, santosh, admitSantosh } = await ward();
    await admitSantosh();
    // Listed twice, but ordered once.
    expect((await order({ patientIds: [ekta, santosh, ekta] })).data).toHaveLength(2);
    expect((await kitchen()).map((item: any) => item.patientName).sort()).toEqual(['Ekta Tyagi', 'Santosh Raskar']);
    for (const id of [ekta, santosh]) {
      const { entries } = (await client.get(`audit?patientId=${id}&kind=CHANGE`)).data;
      expect(entries.filter((entry: any) => entry.summary === 'Order a meal')).toHaveLength(1);
    }
  });
  it('is all or nothing: one outpatient stops it', async () => {
    const { order, kitchen, ekta, santosh } = await ward();
    expect((await order({ patientIds: [ekta, santosh] })).data.error).toContain('Not admitted: Santosh Raskar');
    expect((await order({ patientIds: [] })).status).toBe(400);
    expect(await kitchen()).toEqual([]);
  });
  it('asks before a second order for the same meal and day', async () => {
    const { order, kitchen, ekta, santosh, soup, admitSantosh } = await ward();
    await admitSantosh();
    await order();
    const reply = await order({ patientIds: [ekta, santosh] });
    expect(reply.status).toBe(409);
    expect(reply.data.duplicates).toMatchObject([{ patientId: ekta, patientName: 'Ekta Tyagi', directives: 'Mung Yusha' }]);
    expect(await kitchen()).toHaveLength(1);
    expect((await order({ mealTimeId: soup })).status).toBe(200);
    expect((await order({ date: addDays(TODAY, 1) })).status).toBe(200);
    expect((await order({ patientIds: [ekta, santosh], acceptedPatientIds: [ekta] })).status).toBe(200);
    expect(await kitchen()).toHaveLength(4);
  });
  it('sent twice at the same moment, the second asks', async () => {
    const { order } = await ward();
    expect((await Promise.all([order(), order()])).map((reply) => reply.status).sort()).toEqual([200, 409]);
  });
});

it('meals show on the day they are for, in the order they are served', async () => {
  const { order, kitchen, breakfast, soup } = await ward();
  const tomorrow = addDays(TODAY, 1);
  await order({ date: tomorrow });
  await order({ date: tomorrow, mealTimeId: breakfast, dishId: '', directives: 'Tea' });
  await order({ date: tomorrow, mealTimeId: soup });
  expect(await kitchen()).toEqual([]);
  expect((await kitchen(tomorrow)).map((item: any) => item.meal.split(' ')[0])).toEqual(['Breakfast', 'Evening', 'Dinner']);
  expect((await order({ date: addDays(TODAY, -1) })).data.error).toContain('past');
});

it('a discharge stops meals not yet delivered, keeps them visible, and leaves them off the bill', async () => {
  const { client, order, kitchen, ekta, soup, roomId } = await ward();
  const tomorrow = addDays(TODAY, 1);
  const { data: [eaten] } = await order({ mealTimeId: soup });
  await client.call('PATCH', `meal-orders/${eaten.id}`, { status: 'Delivered' });
  await order();
  await order({ date: tomorrow });
  await client.call('DELETE', `patients/${ekta}/admission`);
  const [stopped] = await kitchen(tomorrow);
  expect(stopped).toMatchObject({ status: 'Stopped', patientName: 'Ekta Tyagi' });
  expect((await kitchen()).map((item: any) => item.status)).toEqual(['Stopped']);
  expect((await client.call('PATCH', `meal-orders/${stopped.id}`, { status: 'In Preparation' })).data.error).toContain('discharged');
  expect((await client.get(`patients/${ekta}/billable`)).data.options).toHaveLength(1);
  // Back again: what was stopped stays stopped, and a new order isn't a repeat.
  await client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
  expect((await order({ date: tomorrow })).status).toBe(200);
});

it('meal times can be added, renamed, moved and deleted without breaking dishes', async () => {
  const { client, times, soup, dinner, dish, order, kitchen } = await ward();
  await order();
  const { data: snack } = await client.post('meal-times', { name: 'Snack' });
  const { data: moved } = await client.call('PATCH', `meal-times/${snack.id}`, { moveUp: true });
  expect(moved.map((time: any) => time.id)).toEqual([...times.slice(0, 3).map((time: any) => time.id), snack.id, dinner]);
  expect((await client.call('PATCH', `meal-times/${times[0].id}`, { moveUp: true })).data[0].id).toBe(times[0].id);
  expect((await client.call('PATCH', `meal-times/${snack.id}`, { name: 'dinner (ratri bhojana)' })).data.error).toContain('already exists');
  await client.call('PATCH', `meal-times/${dinner}`, { name: 'Supper' });
  expect((await order()).status).toBe(409); // still the same meal

  await client.call('DELETE', `meal-times/${soup}`);
  expect((await dish('Mung Yusha')).mealTimeIds).toEqual([dinner]);
  expect((await client.call('DELETE', `meal-times/${dinner}`)).data.error).toContain('Mung Yusha');
  expect((await kitchen())[0].meal).toBe('Dinner (Ratri Bhojana)');
});

it('the kitchen manages dishes, and the ward orders meals', async () => {
  const { client, hospitalId, order, yusha, dinner, ekta } = await ward();
  const set = async (permissions: object) => {
    const priya = (await client.get('staff')).data.find((item: any) => item.staffName === 'Priya Sharma');
    expect((await client.call('PATCH', `staff/${priya.id}`, { permissions: { ...priya.permissions, ...permissions } })).status).toBe(200);
  };
  const [on, off] = [{ view: true, edit: true }, { view: true, edit: false }];
  const priya = new Client();
  await priya.signIn(hospitalId, 'Priya');
  const meal = { patientIds: [ekta], mealTimeId: dinner, dishId: yusha.id, date: TODAY };
  const dish = { name: 'X', mealTimeIds: [], tags: '', allergens: '' };
  await set({ kitchen: on, ipd: off });
  expect([(await priya.post('dishes', dish)).status, (await priya.post('meal-orders', meal)).status]).toEqual([200, 403]);
  await set({ kitchen: off, ipd: on });
  expect([(await priya.post('dishes', { ...dish, name: 'Y' })).status, (await priya.post('meal-orders', meal)).status]).toEqual([403, 200]);
  expect((await order()).status).toBe(409);
});

it('a new hospital starts with meal times and no dishes', async () => {
  const { client } = await demoHospital();
  const { data } = await client.post('hospitals', { name: `Menu ${Date.now()}`, city: '', phone: '', address: '', pin: '483920' });
  const admin = new Client();
  await admin.signIn(data.id, 'Facility Admin', '483920');
  await admin.post('session/pin', { current: '483920', next: '730184' });
  expect((await admin.get('meal-times')).data).toHaveLength(4);
  expect((await admin.get('dishes')).data).toEqual([]);
  await prisma.hospital.delete({ where: { id: data.id } });
});

describe('charging for meals', () => {
  it('follows the dish’s tag, keeps the price of the day, and bills each meal once', async () => {
    const { client, order, lunch, dinner, ekta } = await ward();
    const thali = { name: 'Thali', mealTimeIds: [], tags: '', allergens: '', isCharged: true, price: 120, gstRate: 5, sacCode: '9963' };
    expect((await client.post('dishes', { ...thali, price: 0 })).data.error).toContain('price');
    const { data: dish } = await client.post('dishes', thali);
    const { data: [meal] } = await order({ dishId: dish.id, mealTimeId: lunch, price: 1 });
    expect(meal).toMatchObject({ price: 120, gstRate: 5, isBilled: false });
    await order({ dishId: dish.id, date: addDays(TODAY, 1) }); // not eaten yet, so not billed yet
    await order({ mealTimeId: dinner }); // included in the stay
    await client.call('PATCH', `dishes/${dish.id}`, { ...thali, price: 500 });

    const options = async () => (await client.get(`patients/${ekta}/billable`)).data.options;
    const [charged, included] = await options();
    expect(charged).toMatchObject({ source: 'CHARGED_MEAL', rate: 120, gstRate: 5, mealId: meal.id });
    expect(included).toMatchObject({ source: 'DIET_LOG', rate: 0 });
    const item = { description: charged.name, amount: charged.rate, gstRate: 5, sacCode: '9963', mealId: meal.id };
    const bill = { patientId: ekta, patientName: '', items: [item], paymentMode: 'Cash' };
    // Two people billing at the same moment: only one goes through.
    const replies = await Promise.all([client.post('invoices', bill), client.post('invoices', bill)]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    expect(replies.find((reply) => reply.status === 200)!.data.invoice).toMatchObject({ amount: 126, taxAmount: 6 });
    expect((await options()).map((option: any) => option.source)).toEqual(['DIET_LOG']);
    expect((await client.get(`patients/${ekta}/care`)).data.diets.find((diet: any) => diet.id === meal.id).isBilled).toBe(true);
  });
  it('a typed meal can be charged, and one patient’s meal never goes on another’s bill', async () => {
    const { client, order, ekta, santosh } = await ward();
    const { data: [meal] } = await order({ dishId: '', directives: 'Fruit plate', price: 80 });
    const item = { description: 'x', amount: 80, mealId: meal.id };
    expect((await client.post('invoices', { patientId: santosh, patientName: '', items: [item], paymentMode: 'Cash' })).status).toBe(409);
    expect((await client.post('invoices', { patientName: 'Walk-in', items: [item], paymentMode: 'Cash' })).status).toBe(409);
    expect((await client.post('invoices', { patientId: ekta, patientName: '', items: [item], paymentMode: 'Cash' })).status).toBe(200);
  });
});
