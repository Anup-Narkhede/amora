import { describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '@/lib/dates';
import { prisma } from '@/lib/server/db';
import { Client, demoHospital } from './client';

const TODAY = todayLocal();
const TOMORROW = addDays(TODAY, 1);

async function clinic() {
  const hospital = await demoHospital();
  const { client, patientId, roomId } = hospital;
  const [ekta, santosh] = [await patientId('Ekta Tyagi'), await patientId('Santosh Raskar')];
  const [breakfast, lunch, , dinner] = (await client.get('meal-times')).data.map((time: any) => time.id);
  const yusha = (await client.get('dishes')).data.find((item: any) => item.name === 'Mung Yusha');
  const plan = {
    name: 'Light diet', days: 2, advice: 'Warm water only',
    meals: [
      { day: 1, mealTimeId: lunch, dishId: '', directives: 'Rice gruel' },
      { day: 1, mealTimeId: dinner, dishId: yusha.id, directives: '' },
      { day: 2, mealTimeId: breakfast, dishId: '', directives: 'Tea' },
    ],
  };
  const admit = async () => client.post(`patients/${ekta}/admission`, { roomId: await roomId('101') });
  const prescribe = (more: object = {}, patient = ekta) => client.post(`patients/${patient}/diets`, { ...plan, startDate: TOMORROW, ...more });
  const kitchen = async (date: string) => (await client.get(`meal-orders?date=${date}`)).data;
  const diets = async (patient = ekta) => (await client.get(`patients/${patient}/diets`)).data;
  return { ...hospital, ekta, santosh, breakfast, lunch, dinner, yusha, plan, admit, prescribe, kitchen, diets };
}

describe('for an admitted patient', () => {
  it('every meal reaches the kitchen on its own day, once', async () => {
    const { admit, prescribe, kitchen } = await clinic();
    await admit();
    const { data, status } = await prescribe();
    expect(status).toBe(200);
    expect(data).toMatchObject({ isForKitchen: true, startDate: TOMORROW, endDate: addDays(TOMORROW, 1), doctorName: 'Dr. Vivek Tyagi' });
    expect(await kitchen(TODAY)).toEqual([]);
    expect(await kitchen(TOMORROW)).toMatchObject([{ directives: 'Rice gruel', note: 'Warm water only' }, { directives: 'Mung Yusha', status: 'Ordered for Kitchen' }]);
    expect(await kitchen(addDays(TOMORROW, 1))).toMatchObject([{ directives: 'Tea' }]);
    expect(await kitchen(addDays(TOMORROW, 2))).toEqual([]);
  });
  it('a charged dish keeps its price on the bill', async () => {
    const { client, admit, prescribe, ekta, lunch } = await clinic();
    await admit();
    const { data: dish } = await client.post('dishes', { name: 'Thali', mealTimeIds: [], tags: '', allergens: 'milk', isCharged: true, price: 120, gstRate: 5, sacCode: '' });
    await prescribe({ startDate: TODAY, meals: [{ day: 1, mealTimeId: lunch, dishId: dish.id, directives: '' }, { day: 2, mealTimeId: lunch, dishId: dish.id, directives: '' }] });
    const { data } = await client.get(`patients/${ekta}/billable`);
    // Tomorrow's isn't billed yet.
    expect(data.options).toMatchObject([{ source: 'CHARGED_MEAL', rate: 120 }]);
  });
  it('meals already ordered are reported first, and nothing is saved until accepted', async () => {
    const { client, admit, prescribe, kitchen, diets, ekta, lunch } = await clinic();
    await admit();
    await client.post('meal-orders', { patientIds: [ekta], mealTimeId: lunch, dishId: '', directives: 'Khichdi', date: TOMORROW });
    const reply = await prescribe();
    expect(reply.status).toBe(409);
    expect(reply.data.duplicates).toMatchObject([{ directives: 'Khichdi' }]);
    expect([await diets(), (await kitchen(TOMORROW)).length]).toEqual([[], 1]);
    expect((await prescribe({ acceptDuplicates: true })).status).toBe(200);
    expect(await kitchen(TOMORROW)).toHaveLength(3);
  });
  it('sent twice at the same moment, only one is prescribed', async () => {
    const { admit, prescribe, kitchen } = await clinic();
    await admit();
    expect((await Promise.all([prescribe(), prescribe()])).map((reply) => reply.status).sort()).toEqual([200, 400]);
    expect(await kitchen(TOMORROW)).toHaveLength(2);
  });
  it('a discharge stops the kitchen, and the plan carries on at home', async () => {
    const { client, admit, prescribe, kitchen, diets, ekta } = await clinic();
    await admit();
    await prescribe({ startDate: TODAY });
    const [lunch] = await kitchen(TODAY);
    await client.call('PATCH', `meal-orders/${lunch.id}`, { status: 'Delivered' });
    await client.call('DELETE', `patients/${ekta}/admission`);
    expect(await diets()).toMatchObject([{ isForKitchen: false }]);
    expect((await diets())[0].stoppedOn).toBeUndefined();
    expect((await kitchen(TOMORROW)).map((meal: any) => meal.status)).toEqual(['Stopped']);
    // Admitted again: the kitchen doesn't start by itself.
    await admit();
    expect((await kitchen(TOMORROW)).map((meal: any) => meal.status)).toEqual(['Stopped']);
  });
});

describe('stopping', () => {
  it('takes undelivered meals off, keeps delivered ones, and frees the days', async () => {
    const { client, admit, prescribe, kitchen } = await clinic();
    await admit();
    const { data: diet } = await prescribe({ startDate: TODAY });
    const [lunch] = await kitchen(TODAY);
    await client.call('PATCH', `meal-orders/${lunch.id}`, { status: 'Delivered' });
    expect((await prescribe({ name: 'Other', startDate: TODAY })).data.error).toContain('already covers');
    expect((await client.call('PATCH', `patient-diets/${diet.id}`, { stop: true })).data).toMatchObject({ stoppedOn: TODAY, isForKitchen: false });
    expect((await kitchen(TODAY)).map((meal: any) => meal.status)).toEqual(['Delivered', 'Stopped']);
    expect((await client.call('PATCH', `patient-diets/${diet.id}`, { stop: true })).data.error).toContain('already ended');
    expect((await prescribe({ name: 'Other' })).status).toBe(200);
  });
  it('leaves meals that were ordered separately', async () => {
    const { client, admit, prescribe, kitchen, ekta, breakfast } = await clinic();
    await admit();
    await client.post('meal-orders', { patientIds: [ekta], mealTimeId: breakfast, dishId: '', directives: 'Toast', date: TOMORROW });
    const { data: diet } = await prescribe();
    await client.call('PATCH', `patient-diets/${diet.id}`, { stop: true });
    expect((await kitchen(TOMORROW)).map((meal: any) => [meal.directives, meal.status])).toEqual([['Toast', 'Ordered for Kitchen'], ['Rice gruel', 'Stopped'], ['Mung Yusha', 'Stopped']]);
  });
});

it('at home nothing goes to the kitchen', async () => {
  const { hospitalId, prescribe, diets } = await clinic();
  expect((await prescribe()).data.isForKitchen).toBe(false);
  expect(await diets()).toHaveLength(1);
  expect(await prisma.diet.count({ where: { hospitalId } })).toBe(0);
});

it('refuses the past, and a dish that is switched off', async () => {
  const { client, prescribe, yusha, diets } = await clinic();
  expect((await prescribe({ startDate: addDays(TODAY, -1) })).data.error).toContain('past');
  await client.call('PATCH', `dishes/${yusha.id}`, { isAvailable: false });
  expect((await prescribe()).data.error).toContain('switched off');
  expect(await diets()).toEqual([]);
});

it('saved plans can be changed and deleted without touching what was prescribed', async () => {
  const { client, plan, prescribe, diets, yusha } = await clinic();
  const { data: saved } = await client.post('diet-plans', plan);
  expect((await client.post('diet-plans', { ...plan, name: 'light DIET' })).data.error).toContain('already exists');
  await prescribe();
  expect((await client.call('PATCH', `diet-plans/${saved.id}`, { ...plan, days: 1, meals: plan.meals.slice(0, 1) })).data.meals).toHaveLength(1);
  await client.call('DELETE', `dishes/${yusha.id}`);
  await client.call('DELETE', `diet-plans/${saved.id}`);
  expect((await client.get('diet-plans')).data).toEqual([]);
  expect((await diets())[0].meals.map((meal: any) => meal.directives)).toEqual(['Rice gruel', 'Mung Yusha', 'Tea']);
});

it('only doctors prescribe, stop and save plans, and each change is on the patient’s activity log', async () => {
  const { client, hospitalId, plan, prescribe, ekta } = await clinic();
  const { data: diet } = await prescribe();
  await client.call('PATCH', `patient-diets/${diet.id}`, { stop: true });
  const nurse = new Client();
  await nurse.signIn(hospitalId, 'Priya');
  expect((await nurse.get(`patients/${ekta}/diets`)).status).toBe(200);
  expect((await nurse.post(`patients/${ekta}/diets`, { ...plan, startDate: TOMORROW })).status).toBe(403);
  expect((await nurse.post('diet-plans', plan)).status).toBe(403);
  expect((await nurse.call('PATCH', `patient-diets/${diet.id}`, { stop: true })).status).toBe(403);
  const { entries } = (await client.get(`audit?patientId=${ekta}&kind=CHANGE`)).data;
  expect(entries.map((entry: any) => entry.summary)).toEqual(["Stop a patient's diet plan", 'Prescribe a diet plan']);
});

it('never crosses to another hospital', async () => {
  const [one, two] = [await clinic(), await clinic()];
  const { data: diet } = await one.prescribe();
  const { data: saved } = await one.client.post('diet-plans', one.plan);
  expect((await two.client.get('diet-plans')).data).toEqual([]);
  expect((await two.client.get(`patients/${one.ekta}/diets`)).status).toBe(404);
  expect((await two.prescribe({}, one.ekta)).status).toBe(404);
  expect((await two.prescribe({ meals: [{ day: 1, mealTimeId: two.dinner, dishId: one.yusha.id, directives: '' }] })).status).toBe(400);
  expect((await two.client.call('PATCH', `patient-diets/${diet.id}`, { stop: true })).status).toBe(404);
  expect((await two.client.call('PATCH', `diet-plans/${saved.id}`, two.plan)).status).toBe(404);
  expect((await two.client.call('DELETE', `diet-plans/${saved.id}`)).status).toBe(404);
});
