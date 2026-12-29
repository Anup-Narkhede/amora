'use client';

import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { FormDialog } from '@/components/app/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { Dish, MealTime } from '@/features/menus/logic';
import { useAction } from '@/lib/hooks';
import { toEditable, type DietPlan } from '../logic';
import { dietPlanStore } from '../store';
import { PlanFields, toInput, type PlanValues } from './plan-fields';

export function DroppedMeals({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Alert className="border-warning/50 bg-warning/10">
      <TriangleAlert className="text-warning" />
      <AlertDescription className="text-foreground">
        {count} {count === 1 ? 'meal was' : 'meals were'} left out, because the meal time no longer exists. Check each day.
      </AlertDescription>
    </Alert>
  );
}

/** Adds or edits a saved plan. */
export function PlanDialog({ editing, mealTimes, dishes, onClose }: {
  editing?: DietPlan;
  mealTimes: MealTime[];
  dishes: Dish[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const [{ dropped, ...initial }] = useState(() => {
    const { meals, dropped } = toEditable(editing?.meals ?? [], mealTimes, dishes);
    return { name: editing?.name ?? '', days: String(editing?.days ?? 3), advice: editing?.advice ?? '', meals, dropped };
  });
  const [values, setValues] = useState<PlanValues>(initial);
  return (
    <FormDialog
      wide
      title={editing ? `Edit ${editing.name}` : 'Add diet plan'}
      description={editing ? 'Patients already on this plan keep the one they were given.' : 'Save it once, then prescribe it to any patient.'}
      submitLabel={editing ? 'Save changes' : 'Save plan'}
      onClose={onClose}
      onSubmit={() =>
        save(() => (editing ? dietPlanStore.update(editing.id, toInput(values)) : dietPlanStore.create(toInput(values))), (plan) => `${plan.name} saved.`)
      }
    >
      <DroppedMeals count={dropped} />
      <PlanFields values={values} onChange={setValues} mealTimes={mealTimes} dishes={dishes} />
    </FormDialog>
  );
}
