import { describe, expect, it } from 'vitest';
import {
  createDiet, createSoapNote, createTherapy, createVitals, hasReadings, todaysReadings,
} from '@/features/ipd/logic';
import { checkDish } from '@/features/menus/logic';

const NOW = new Date(2026, 11, 29, 16, 5);

it('createTherapy keeps the name, price and GST it was given with', () => {
  const given = { name: ' Shirodhara ', price: 1500, gstRate: 5, sacCode: '9993' };
  expect(createTherapy(given, 'Anand', NOW)).toMatchObject({
    procedure: 'Shirodhara', price: '1500', gstRate: 5, sacCode: '9993', therapist: 'Anand', date: 'Dec 29, 2026', isBilled: false,
  });
  expect(() => createTherapy({ ...given, name: ' ' }, 'Anand', NOW)).toThrow('which therapy');
  for (const price of [-1, NaN]) expect(() => createTherapy({ ...given, price }, 'Anand', NOW)).toThrow('price');
});

describe('todaysReadings', () => {
  const entry = (date: string, more: object) => ({
    id: date, date, bp: 'Not measured', temp: 'Not measured', pulse: 'Not measured', spo2: 'Not measured', weight: 'Not measured', respRate: 'Not measured', nurse: 'P', ...more,
  });
  it('takes the newest of each from today, without units', () =>
    expect(todaysReadings([
      entry('Dec 29, 2026 04:05 PM', { bp: '130/85 mmHg' }),
      entry('Dec 29, 2026 09:00 AM', { bp: '120/80 mmHg', weight: '62.5 kg', temp: '99 °F', respRate: '18 /min', spo2: '97%' }),
    ], '2026-12-29')).toEqual({ bp: '130/85', temp: '99', pulse: '', spo2: '97', weight: '62.5', respRate: '18' }));
  it('never uses an older day', () =>
    expect(hasReadings(todaysReadings([entry('Dec 28, 2026 11:59 PM', { bp: '120/80 mmHg' })], '2026-12-29'))).toBe(false));
});

describe('createVitals', () => {
  it('adds units, and never invents a reading that was left blank', () =>
    expect(createVitals({ bp: ' ', temp: '99', pulse: '', spo2: '97%', weight: '62.5', respRate: '', nurse: 'Priya' }, NOW)).toMatchObject({
      bp: 'Not measured', temp: '99 °F', pulse: 'Not measured', spo2: '97%', weight: '62.5 kg', respRate: 'Not measured', nurse: 'Priya', date: 'Dec 29, 2026 04:05 PM',
    }));
  it('needs at least one reading', () =>
    expect(() => createVitals({ bp: '', temp: ' ', pulse: '', spo2: '', weight: '', respRate: '', nurse: 'Priya' }, NOW)).toThrow('at least one'));
});

describe('meals', () => {
  const lunch = { id: 'm1', name: 'Lunch' };
  const dish = { id: 'd1', name: 'Mung Yusha', mealTimeIds: ['m1'], tags: 'No salt', allergens: 'milk', isAvailable: true, isCharged: true, price: 120, gstRate: 5, sacCode: '9963' };
  const order = { mealTime: lunch, directives: ' Soup ', note: ' half ', date: '2026-12-29' };
  const create = (more: object = {}) => createDiet({ ...order, ...more }, '2026-12-29');
  it('B10: every meal gets its own id', () => expect(create().id).not.toBe(create().id));
  it('B12: is saved with a status the kitchen uses', () =>
    expect(create()).toMatchObject({ meal: 'Lunch', directives: 'Soup', note: 'half', status: 'Ordered for Kitchen', dishId: null }));
  it('from the menu keeps the dish’s name, tags and allergens', () =>
    expect(create({ dish })).toMatchObject({ directives: 'Mung Yusha', details: 'No salt. Contains milk', dishId: 'd1', price: 120, gstRate: 5, sacCode: '9963' }));
  it('typed by hand can have a price, and is included without one', () => {
    expect(create().price).toBe(0);
    expect(create({ price: 80 })).toMatchObject({ price: 80, gstRate: 0 });
    expect(create({ dish, price: 1 }).price).toBe(120); // the menu decides
    expect(() => create({ price: -1 })).toThrow('price');
  });
  it('refuses a dish that is off or not for this meal, an empty order, and the past', () => {
    expect(() => create({ dish: { ...dish, isAvailable: false } })).toThrow('switched off');
    expect(() => create({ dish: { ...dish, mealTimeIds: ['m2'] } })).toThrow("isn't served at Lunch");
    expect(() => create({ directives: ' ' })).toThrow('Choose a dish');
    expect(() => create({ date: '2026-12-28' })).toThrow('past');
    expect(create({ dish: { ...dish, mealTimeIds: [] }, date: '2027-01-02' }).servedOn).toBe('2027-01-02');
  });
});

it('checkDish tidies the name, keeps the order of the day, and refuses repeats', () => {
  const times = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const input = { name: ' Mung  Yusha ', mealTimeIds: ['b', 'a'], tags: '', allergens: ' milk ', isCharged: false, price: 50, gstRate: 5, sacCode: 'x' };
  // Included in the stay: no price is kept.
  expect(checkDish(input, [], times)).toEqual({ name: 'Mung Yusha', mealTimeIds: ['a', 'b'], tags: '', allergens: 'milk', isCharged: false, price: 0, gstRate: 0, sacCode: '' });
  expect(checkDish({ ...input, isCharged: true }, [], times)).toMatchObject({ isCharged: true, price: 50, gstRate: 5 });
  for (const price of [0, -5, NaN]) expect(() => checkDish({ ...input, isCharged: true, price }, [], times)).toThrow('price');
  expect(() => checkDish({ ...input, isCharged: true, gstRate: 7 }, [], times)).toThrow('GST');
  expect(() => checkDish(input, [{ name: 'MUNG yusha' }], times)).toThrow('already exists');
  expect(() => checkDish({ ...input, name: ' ' }, [], times)).toThrow('name');
  expect(() => checkDish({ ...input, mealTimeIds: ['x'] }, [], times)).toThrow('listed meal times');
});

it('createSoapNote needs text', () => {
  expect(createSoapNote(' Better ', 'Dr. V', NOW)).toMatchObject({ note: 'Better', physician: 'Dr. V' });
  expect(() => createSoapNote('', 'Dr. V', NOW)).toThrow('note');
});
