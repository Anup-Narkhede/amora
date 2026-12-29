import { describe, expect, it } from 'vitest';
import {
  createDiet, createSoapNote, createTherapy, createVitals, normalizeDiet, normalizeEntry, parseProcedure,
} from '@/features/ipd/logic';

const NOW = new Date(2026, 11, 29, 16, 5);

it.each([
  ['Shirodhara — ₹1500 (45 Mins)', { name: 'Shirodhara', price: 1500 }],
  ['Abhyanga & Swedana — ₹1,200 (60 Mins)', { name: 'Abhyanga & Swedana', price: 1200 }],
  ['Nasya', { name: 'Nasya', price: 0 }],
  ['', { name: '', price: 0 }],
])('parseProcedure(%j)', (label, expected) => expect(parseProcedure(label)).toEqual(expected));

it('createTherapy records the name, price and date', () => {
  expect(createTherapy('Shirodhara — ₹1500 (45 Mins)', 'Anand', NOW)).toMatchObject({
    procedure: 'Shirodhara', price: '1500', therapist: 'Anand', date: 'Dec 29, 2026',
  });
  expect(() => createTherapy('', 'Anand', NOW)).toThrow('procedure');
});

it('createVitals adds units and defaults', () =>
  expect(createVitals({ bp: ' ', temp: '99', pulse: '', spo2: '97', nurse: 'Priya' }, NOW)).toMatchObject({
    bp: '120/80', temp: '99 °F', pulse: '72 bpm', spo2: '97%', date: 'Dec 29, 2026 04:05 PM',
  }));

describe('meals', () => {
  it('B10: every meal gets its own id', () =>
    expect(createDiet('Lunch', 'Soup', NOW).id).not.toBe(createDiet('Lunch', 'Soup', NOW).id));
  it('needs directives', () => expect(() => createDiet('Lunch', '  ', NOW)).toThrow('directives'));
  it('B12: reads both sets of field names', () =>
    expect(normalizeDiet({ mealType: 'Lunch', dietInstruction: 'Soup' })).toMatchObject({ meal: 'Lunch', directives: 'Soup' }));
  it('replaces a status the kitchen does not use', () => {
    expect(normalizeDiet({ status: 'Dispatched to Kitchen' }).status).toBe('Ordered for Kitchen');
    expect(normalizeDiet({ status: 'Delivered' }).status).toBe('Delivered');
  });
});

it('older entries keep the same id when a newer one is added', () => {
  const normalize = normalizeEntry('vitals');
  const before = [{ bp: 'a' }, { bp: 'b' }].map((entry, i, all) => normalize<any>(entry, i, all.length));
  const after = [{ id: 'new' }, { bp: 'a' }, { bp: 'b' }].map((entry, i, all) => normalize<any>(entry, i, all.length));
  expect(after.slice(1)).toEqual(before);
});

it('createSoapNote needs text', () => {
  expect(createSoapNote(' Better ', 'Dr. V', NOW)).toMatchObject({ note: 'Better', physician: 'Dr. V' });
  expect(() => createSoapNote('', 'Dr. V', NOW)).toThrow('note');
});
