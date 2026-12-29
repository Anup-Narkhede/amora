import { describe, expect, it } from 'vitest';
import {
  createDiet, createSoapNote, createTherapy, createVitals,
} from '@/features/ipd/logic';

const NOW = new Date(2026, 11, 29, 16, 5);

it('createTherapy keeps the name, price and GST it was given with', () => {
  const given = { name: ' Shirodhara ', price: 1500, gstRate: 5, sacCode: '9993' };
  expect(createTherapy(given, 'Anand', NOW)).toMatchObject({
    procedure: 'Shirodhara', price: '1500', gstRate: 5, sacCode: '9993', therapist: 'Anand', date: 'Dec 29, 2026', isBilled: false,
  });
  expect(() => createTherapy({ ...given, name: ' ' }, 'Anand', NOW)).toThrow('which therapy');
  for (const price of [-1, NaN]) expect(() => createTherapy({ ...given, price }, 'Anand', NOW)).toThrow('price');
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
