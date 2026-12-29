'use client';

import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { CheckboxField, SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { mealOrderStore } from '@/features/ipd/store';
import type { DuplicateMeal } from '@/features/ipd/types';
import { shortStatus } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import { todayLocal } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { useAction, useForm } from '@/lib/hooks';
import { chargeLabel, suits, type Dish, type MealTime } from '../logic';

/** Sends a dish to the kitchen for one or more admitted patients. */
export function AssignDialog({ dish, mealTimes, patients, onClose }: {
  dish: Dish;
  mealTimes: MealTime[];
  /** Admitted patients only. */
  patients: Patient[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const times = mealTimes.filter((time) => suits(dish, time.id));
  const { values, setValues, bind } = useForm({ patientIds: [] as string[], mealTimeId: times[0]?.id ?? '', date: todayLocal(), note: '' });
  // They count only while the entries stay the same.
  const [reported, setReported] = useState<{ values: typeof values; duplicates: DuplicateMeal[] } | null>(null);
  const duplicates = reported?.values === values ? reported.duplicates : [];
  const chosen = values.patientIds.filter((id) => patients.some((patient) => patient.id === id));

  const setChosen = (patientIds: string[]) => setValues((current) => ({ ...current, patientIds }));
  const submit = async () => {
    try {
      await save(
        () =>
          mealOrderStore.create({
            ...values,
            patientIds: chosen,
            dishId: dish.id,
            directives: '',
            price: 0,
            acceptedPatientIds: duplicates.map((item) => item.patientId),
          }),
        (orders) => `${dish.name} sent to the kitchen for ${orders.length === 1 ? orders[0].patientName : `${orders.length} patients`}.`
      );
    } catch (error) {
      if (error instanceof AppError && error.data.duplicates) setReported({ values, duplicates: error.data.duplicates as DuplicateMeal[] });
      throw error;
    }
  };

  return (
    <FormDialog
      title={`Assign ${dish.name}`}
      description={[dish.isCharged ? `Charged separately: ${chargeLabel(dish)} for each patient` : 'Included in the stay', dish.tags].filter(Boolean).join('. ')}
      submitLabel={duplicates.length > 0 ? 'Assign anyway' : chosen.length > 1 ? `Assign to ${chosen.length} patients` : 'Assign'}
      disabled={chosen.length === 0}
      onClose={onClose}
      onSubmit={submit}
    >
      {dish.allergens && (
        <Alert className="border-warning/50 bg-warning/10">
          <TriangleAlert className="text-warning" />
          <AlertTitle>Contains {dish.allergens}</AlertTitle>
          <AlertDescription className="text-foreground">Check each patient&apos;s allergies yourself. The app doesn&apos;t record them.</AlertDescription>
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-4">
        <SelectField label="Meal" options={times.map((time) => ({ value: time.id, label: time.name }))} {...bind('mealTimeId')} />
        <TextField label="Date" type="date" required min={todayLocal()} {...bind('date')} />
      </div>
      <fieldset className="rounded-lg border px-3 py-2">
        <legend className="px-1 text-xs text-muted-foreground">Admitted patients</legend>
        {patients.length === 0 && <p className="py-2 text-sm text-muted-foreground">No one is admitted right now.</p>}
        {patients.length > 1 && (
          <CheckboxField
            label="Everyone"
            checked={chosen.length === patients.length}
            onChange={(checked) => setChosen(checked ? patients.map((patient) => patient.id) : [])}
          />
        )}
        {patients.map((patient) => (
          <CheckboxField
            key={patient.id}
            label={patient.fullName}
            checked={chosen.includes(patient.id)}
            onChange={(checked) => setChosen(checked ? [...chosen, patient.id] : chosen.filter((id) => id !== patient.id))}
          >
            <span className="text-sm text-muted-foreground">{shortStatus(patient.careStatus).replace('In ', '')}</span>
          </CheckboxField>
        ))}
      </fieldset>
      <TextField label="Note for the kitchen" placeholder="e.g. Half portion" {...bind('note')} />
      <div role="status">
        {duplicates.length > 0 && (
          <Alert className="border-warning/50 bg-warning/10">
            <TriangleAlert className="text-warning" />
            <AlertTitle>Already ordered for this meal</AlertTitle>
            <AlertDescription className="text-foreground">
              <ul className="list-disc pl-4">
                {duplicates.map((item, index) => <li key={index}>{item.patientName}: {item.directives}</li>)}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </div>
    </FormDialog>
  );
}
