'use client';

import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { DuplicateMeal } from '@/features/ipd/types';
import type { Dish, MealTime } from '@/features/menus/logic';
import { isHospitalized } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import { addDays, todayLocal } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { useAction } from '@/lib/hooks';
import { endOf, toEditable, type DietPlan } from '../logic';
import { patientDietStore } from '../store';
import { showDay } from './diet-print';
import { DroppedMeals } from './plan-dialog';
import { daysOf, PlanFields, toInput, type PlanValues } from './plan-fields';

const BLANK: PlanValues = { name: '', days: '3', advice: '', meals: [] };

/** Prescribes a saved plan, changed for this patient if needed, or a new one. */
export function PrescribeDialog({ patient, plans, mealTimes, dishes, onClose }: {
  patient: Patient;
  plans: DietPlan[];
  mealTimes: MealTime[];
  dishes: Dish[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const load = (plan?: DietPlan) => {
    if (!plan) return { values: BLANK, dropped: 0 };
    const { meals, dropped } = toEditable(plan.meals, mealTimes, dishes);
    return { values: { name: plan.name, days: String(plan.days), advice: plan.advice, meals }, dropped };
  };
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const [{ values, dropped }, setForm] = useState(() => load(plans[0]));
  // Breakfast may be over by now, so it starts tomorrow unless the doctor says otherwise.
  const [startDate, setStartDate] = useState(() => addDays(todayLocal(), 1));
  // They count only while the entries stay the same.
  const [reported, setReported] = useState<{ values: PlanValues; startDate: string; duplicates: DuplicateMeal[] } | null>(null);
  const duplicates = reported?.values === values && reported.startDate === startDate ? reported.duplicates : [];
  const admitted = isHospitalized(patient.careStatus);
  const days = daysOf(values);

  const submit = async () => {
    try {
      await save(
        () => patientDietStore.prescribe(patient.id, { ...toInput(values), startDate, acceptDuplicates: duplicates.length > 0 }),
        (diet) => (diet.isForKitchen ? `${diet.name} prescribed. The kitchen has the meals for each day.` : `${diet.name} prescribed. Print it for the patient.`)
      );
    } catch (error) {
      if (error instanceof AppError && error.data.duplicates) setReported({ values, startDate, duplicates: error.data.duplicates as DuplicateMeal[] });
      throw error;
    }
  };

  return (
    <FormDialog
      wide
      title={`Prescribe a diet plan for ${patient.fullName}`}
      description={admitted ? 'Admitted: each meal goes to the kitchen on its day.' : 'At home: print it for the patient. Nothing goes to the kitchen.'}
      submitLabel={duplicates.length > 0 ? 'Prescribe anyway' : 'Prescribe'}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Start from"
          hint="Changes here are only for this patient."
          options={[...plans.map((plan) => ({ value: plan.id, label: plan.name })), { value: '', label: 'A blank plan' }]}
          value={planId}
          onChange={(id) => {
            setPlanId(id);
            setForm(load(plans.find((plan) => plan.id === id)));
          }}
        />
        <TextField
          label="First day"
          type="date"
          required
          min={todayLocal()}
          hint={startDate && days > 0 ? `Until ${showDay(endOf(startDate, days))}` : undefined}
          value={startDate}
          onChange={setStartDate}
        />
      </div>
      <DroppedMeals count={dropped} />
      <PlanFields
        values={values}
        onChange={(change) => setForm((current) => ({ ...current, values: change(current.values) }))}
        mealTimes={mealTimes}
        dishes={dishes}
      />
      <div role="status">
        {duplicates.length > 0 && (
          <Alert className="border-warning/50 bg-warning/10">
            <TriangleAlert className="text-warning" />
            <AlertTitle>Already ordered</AlertTitle>
            <AlertDescription className="text-foreground">
              <ul className="list-disc pl-4">
                {duplicates.map((item, index) => <li key={index}>{item.meal}: {item.directives}</li>)}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </div>
    </FormDialog>
  );
}
