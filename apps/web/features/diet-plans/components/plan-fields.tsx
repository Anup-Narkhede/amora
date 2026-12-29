'use client';

import { CopyPlus } from 'lucide-react';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { Button } from '@/components/ui/button';
import { suits, type Dish, type MealTime } from '@/features/menus/logic';
import { MAX_PLAN_DAYS, type DietPlanInput, type PlanMealInput } from '../logic';

const TYPED = 'TYPED';

/** What the form holds. `days` is text while it's being typed. */
export interface PlanValues {
  name: string;
  days: string;
  advice: string;
  meals: PlanMealInput[];
}

export const daysOf = (values: PlanValues) => Math.min(MAX_PLAN_DAYS, Math.max(0, Math.floor(Number(values.days)) || 0));

export function toInput(values: PlanValues): DietPlanInput {
  const days = Number(values.days);
  return {
    name: values.name,
    days,
    advice: values.advice,
    meals: values.meals.filter((meal) => meal.day <= days),
  };
}

/** The name, length and meals of a plan, day by day. */
export function PlanFields({ values, onChange, mealTimes, dishes }: {
  values: PlanValues;
  onChange: (change: (current: PlanValues) => PlanValues) => void;
  mealTimes: MealTime[];
  dishes: Dish[];
}) {
  const days = daysOf(values);
  const find = (day: number, mealTimeId: string) => values.meals.find((meal) => meal.day === day && meal.mealTimeId === mealTimeId);
  const setMeal = (day: number, mealTimeId: string, meal: Partial<PlanValues['meals'][number]> | null) =>
    onChange((current) => ({
      ...current,
      meals: [
        ...current.meals.filter((item) => item.day !== day || item.mealTimeId !== mealTimeId),
        ...(meal ? [{ day, mealTimeId, dishId: '', directives: '', ...meal }] : []),
      ],
    }));
  const copyDayBefore = (day: number) =>
    onChange((current) => ({
      ...current,
      meals: [...current.meals.filter((meal) => meal.day !== day), ...current.meals.filter((meal) => meal.day === day - 1).map((meal) => ({ ...meal, day }))],
    }));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <TextField label="Plan name" required placeholder="e.g. Light diet" value={values.name} onChange={(name) => onChange((current) => ({ ...current, name }))} />
        <TextField label="Days" type="number" required min={1} max={MAX_PLAN_DAYS} value={values.days} onChange={(value) => onChange((current) => ({ ...current, days: value }))} />
      </div>
      <TextAreaField
        label="Advice"
        rows={2}
        placeholder="e.g. Warm water only. No cold drinks."
        hint="Shown to the kitchen with every meal, and printed for the patient."
        value={values.advice}
        onChange={(advice) => onChange((current) => ({ ...current, advice }))}
      />
      {Array.from({ length: days }, (_, index) => index + 1).map((day) => (
        <fieldset key={day} className="flex flex-col gap-3 rounded-lg border px-3 pt-1 pb-3">
          <legend className="px-1 text-sm font-medium">Day {day}</legend>
          {day > 1 && (
            <Button type="button" variant="ghost" size="sm" className="self-end" onClick={() => copyDayBefore(day)}>
              <CopyPlus /> Same as day {day - 1}
            </Button>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {mealTimes.map((time) => {
              const meal = find(day, time.id);
              const suitable = dishes.filter((dish) => dish.isAvailable && suits(dish, time.id));
              const isTyped = Boolean(meal && !meal.dishId);
              return (
                <div key={time.id} className="flex flex-col gap-2">
                  <SelectField
                    label={`${time.name}, day ${day}`}
                    options={[
                      { value: '', label: 'Nothing' },
                      ...suitable.map((dish) => ({ value: dish.id, label: dish.name })),
                      { value: TYPED, label: 'Something else' },
                    ]}
                    value={!meal ? '' : meal.dishId || TYPED}
                    onChange={(value) => setMeal(day, time.id, value === '' ? null : value === TYPED ? {} : { dishId: value })}
                  />
                  {isTyped && (
                    <TextField
                      label={`What to prepare for ${time.name}, day ${day}`}
                      hideLabel
                      required
                      placeholder="What to prepare"
                      value={meal!.directives}
                      onChange={(directives) => setMeal(day, time.id, { directives })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
    </>
  );
}
