import { describe, expect, it } from 'vitest';
import { checkNoOverlap, checkPlan, dietState, planTable, progress, toEditable, type PatientDiet } from '@/features/diet-plans/logic';
import type { Dish } from '@/features/menus/logic';

const TIMES = [{ id: 'b', name: 'Breakfast' }, { id: 'd', name: 'Dinner' }];
const dish = (more: Partial<Dish> = {}): Dish => ({
  id: 'soup', name: 'Soup', mealTimeIds: ['d'], tags: '', allergens: '', isAvailable: true, isCharged: false, price: 0, gstRate: 0, sacCode: '', ...more,
});
const input = { name: ' Light  diet ', days: 2, advice: ' Warm water ', meals: [
  { day: 2, mealTimeId: 'b', dishId: '', directives: ' Tea ' },
  { day: 1, mealTimeId: 'd', dishId: 'soup', directives: 'ignored' },
  { day: 1, mealTimeId: 'b', dishId: '', directives: 'Gruel' },
] };
const diet = (more: Partial<PatientDiet> = {}): PatientDiet => ({
  id: '1', patientId: 'p', name: 'Light diet', days: 3, advice: '', meals: [], doctorName: 'V', startDate: '2026-12-30', endDate: '2027-01-01', isForKitchen: true, ...more,
});

describe('checkPlan', () => {
  it('tidies the text, fills in names and sorts by day and meal', () =>
    expect(checkPlan(input, TIMES, [dish()])).toEqual({ name: 'Light diet', days: 2, advice: 'Warm water', meals: [
      { day: 1, mealTimeId: 'b', meal: 'Breakfast', dishId: '', directives: 'Gruel' },
      { day: 1, mealTimeId: 'd', meal: 'Dinner', dishId: 'soup', directives: 'Soup' },
      { day: 2, mealTimeId: 'b', meal: 'Breakfast', dishId: '', directives: 'Tea' },
    ] }));
  const meal = input.meals[0];
  it.each([
    ['no name', { name: ' ' }, 'name'],
    ['no days', { days: 0 }, '1 to 60'],
    ['half a day', { days: 1.5 }, '1 to 60'],
    ['too long', { days: 61 }, '1 to 60'],
    ['no meals', { meals: [] }, 'at least one meal'],
    ['a day outside the plan', { meals: [{ ...meal, day: 3 }] }, 'outside the plan'],
    ['the same meal twice', { meals: [meal, meal] }, 'twice'],
    ['nothing to prepare', { meals: [{ ...meal, directives: ' ' }] }, 'what to prepare'],
    ['an unknown meal time', { meals: [{ ...meal, mealTimeId: 'x' }] }, 'listed meal times'],
    ['a deleted dish', { meals: [{ ...meal, dishId: 'gone' }] }, 'no longer on the menu'],
    ['a dish for another meal', { meals: [{ ...meal, dishId: 'soup' }] }, "isn't served"],
  ])('refuses %s', (_, change, message) => expect(() => checkPlan({ ...input, ...change }, TIMES, [dish()])).toThrow(message));
});

describe('checkNoOverlap', () => {
  it('lets plans follow each other, but not share a day', () => {
    expect(() => checkNoOverlap('2027-01-02', 5, [diet()])).not.toThrow();
    expect(() => checkNoOverlap('2026-12-28', 2, [diet()])).not.toThrow();
    expect(() => checkNoOverlap('2027-01-01', 1, [diet()])).toThrow('already covers');
    expect(() => checkNoOverlap('2026-12-01', 60, [diet()])).toThrow('already covers');
  });
  it('frees the day a plan was stopped', () => {
    expect(() => checkNoOverlap('2026-12-31', 3, [diet({ stoppedOn: '2026-12-31' })])).not.toThrow();
    expect(() => checkNoOverlap('2026-12-30', 3, [diet({ stoppedOn: '2026-12-31' })])).toThrow('already covers');
    expect(() => checkNoOverlap('2026-12-30', 3, [diet({ stoppedOn: '2026-12-29' })])).not.toThrow();
  });
});

it.each([['2026-12-29', 'UPCOMING'], ['2026-12-30', 'ONGOING'], ['2027-01-01', 'ONGOING'], ['2027-01-02', 'FINISHED']])('on %s a plan is %s', (today, state) =>
  expect(dietState(diet(), today)).toBe(state));
it('a stopped plan stays stopped, and progress counts from day 1', () => {
  expect(dietState(diet({ stoppedOn: '2026-12-30' }), '2026-12-29')).toBe('STOPPED');
  expect(progress(diet(), '2027-01-01')).toBe('Day 3 of 3');
});

it('planTable keeps empty meals in their column, and can start later', () => {
  const plan = checkPlan(input, TIMES, [dish()]);
  expect(planTable(plan)).toEqual({ times: ['Breakfast', 'Dinner'], days: [{ day: 1, cells: ['Gruel', 'Soup'] }, { day: 2, cells: ['Tea', ''] }] });
  expect(planTable(plan, 2).days.map((row) => row.day)).toEqual([2]);
});

it('toEditable keeps the name of a dish that can no longer be chosen', () => {
  const { meals } = checkPlan(input, TIMES, [dish()]);
  const soup = (dishes: Dish[]) => toEditable(meals, TIMES, dishes).meals[1];
  expect(soup([dish()])).toMatchObject({ dishId: 'soup', directives: '' });
  for (const dishes of [[], [dish({ isAvailable: false })], [dish({ mealTimeIds: ['b'] })]]) expect(soup(dishes)).toMatchObject({ dishId: '', directives: 'Soup' });
  expect(toEditable(meals, [TIMES[1]], [dish()])).toMatchObject({ dropped: 2, meals: [{ mealTimeId: 'd' }] });
});
