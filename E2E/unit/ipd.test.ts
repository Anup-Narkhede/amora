import { describe, expect, it } from 'vitest';
import {
  createDiet, createSoapNote, createTherapy, createVitals, parseProcedure,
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

describe('createVitals', () => {
  it('adds units, and never invents a reading that was left blank', () =>
    expect(createVitals({ bp: ' ', temp: '99', pulse: '', spo2: '97%', nurse: 'Priya' }, NOW)).toMatchObject({
      bp: 'Not measured', temp: '99 °F', pulse: 'Not measured', spo2: '97%', date: 'Dec 29, 2026 04:05 PM',
    }));
  it('needs at least one reading', () =>
    expect(() => createVitals({ bp: '', temp: ' ', pulse: '', spo2: '', nurse: 'Priya' }, NOW)).toThrow('at least one'));
});

describe('meals', () => {
  it('B10: every meal gets its own id', () =>
    expect(createDiet('Lunch', 'Soup', NOW).id).not.toBe(createDiet('Lunch', 'Soup', NOW).id));
  it('B12: is saved with a status the kitchen uses', () =>
    expect(createDiet('Lunch', ' Soup ', NOW)).toMatchObject({ meal: 'Lunch', directives: 'Soup', status: 'Ordered for Kitchen' }));
  it('needs directives', () => expect(() => createDiet('Lunch', '  ', NOW)).toThrow('directives'));
});

it('createSoapNote needs text', () => {
  expect(createSoapNote(' Better ', 'Dr. V', NOW)).toMatchObject({ note: 'Better', physician: 'Dr. V' });
  expect(() => createSoapNote('', 'Dr. V', NOW)).toThrow('note');
});
