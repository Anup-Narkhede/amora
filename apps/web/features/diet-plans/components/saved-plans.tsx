'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import type { Dish, MealTime } from '@/features/menus/logic';
import { useAction, useCollection } from '@/lib/hooks';
import type { DietPlan } from '../logic';
import { dietPlanStore } from '../store';
import { PlanDialog } from './plan-dialog';

/** Plans doctors can prescribe. Only they can change them. */
export function SavedPlans({ hospitalId, mealTimes, dishes, isReady, canEdit }: {
  hospitalId: string;
  mealTimes: MealTime[];
  dishes: Dish[];
  isReady: boolean;
  canEdit: boolean;
}) {
  const { data: plans, loading, error } = useCollection(hospitalId, dietPlanStore);
  const { run } = useAction();
  const [form, setForm] = useState<{ editing?: DietPlan } | null>(null);
  const [deleting, setDeleting] = useState<DietPlan | null>(null);
  return (
    <>
      <Section
        title="Diet plans"
        description="Fixed menus for several days. Doctors prescribe them from the patient's record."
        actions={canEdit && <Button variant="outline" size="sm" disabled={!isReady} onClick={() => setForm({})}><Plus /> Add diet plan</Button>}
      >
        <DataTable
          label="Diet plans"
          rows={plans}
          rowKey={(plan) => plan.id}
          loading={loading}
          error={error}
          empty={canEdit ? 'No diet plans yet.' : 'No diet plans yet. A doctor can add them.'}
          columns={[
            { header: 'Plan', primary: true, cell: (plan) => plan.name },
            { header: 'Days', cell: (plan) => plan.days },
            { header: 'Meals', cell: (plan) => plan.meals.length },
            { header: 'Advice', cell: (plan) => <span className="max-md:text-right">{plan.advice || 'None'}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (plan) =>
                canEdit && (
                  <div className="flex gap-1 md:justify-end">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${plan.name}`} disabled={!isReady} onClick={() => setForm({ editing: plan })}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${plan.name}`} onClick={() => setDeleting(plan)}><Trash2 /></Button>
                  </div>
                ),
            },
          ]}
        />
      </Section>
      {form && <PlanDialog editing={form.editing} mealTimes={mealTimes} dishes={dishes} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          destructive
          title={`Delete ${deleting.name}?`}
          description="Patients already on this plan keep it."
          confirmLabel="Delete diet plan"
          onClose={() => setDeleting(null)}
          onConfirm={() => void run(() => dietPlanStore.remove(deleting.id), `${deleting.name} deleted.`)}
        />
      )}
    </>
  );
}
