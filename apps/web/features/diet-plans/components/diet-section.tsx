'use client';

import { CircleStop, Printer, Salad } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { Section } from '@/components/app/page';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { usePrint } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { dishStore, mealTimeStore } from '@/features/menus/store';
import { isHospitalized } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import type { Session } from '@/features/session/types';
import { addDays, todayLocal } from '@/lib/dates';
import { useAction, useCollection, useQuery } from '@/lib/hooks';
import { dietState, isCurrent, planTable, progress, type DietState, type PatientDiet } from '../logic';
import { dietPlanStore, patientDietStore } from '../store';
import { DietPrint, showDay } from './diet-print';
import { PrescribeDialog } from './prescribe-dialog';

const STATE: Record<DietState, { label: string; tone: Tone }> = {
  UPCOMING: { label: 'Starts soon', tone: 'info' },
  ONGOING: { label: 'Ongoing', tone: 'success' },
  FINISHED: { label: 'Finished', tone: 'neutral' },
  STOPPED: { label: 'Stopped', tone: 'neutral' },
};

/** The patient's diet plans, on their record. */
export function DietSection({ patient, session }: { patient: Patient; session: Session }) {
  const { hospitalId } = session;
  const canPrescribe = isPhysicianOrAdmin(session.user);
  const { data: diets, error } = useQuery<PatientDiet[]>([hospitalId, 'patient-diets', patient.id], () => patientDietStore.list(patient.id), []);
  const plans = useCollection(canPrescribe ? hospitalId : null, dietPlanStore);
  const mealTimes = useCollection(canPrescribe ? hospitalId : null, mealTimeStore);
  const dishes = useCollection(canPrescribe ? hospitalId : null, dishStore);
  const { run } = useAction();
  const { print, printArea } = usePrint();
  const [isPrescribing, setPrescribing] = useState(false);
  const [stopping, setStopping] = useState<PatientDiet | null>(null);
  const today = todayLocal();
  const isLoading = plans.loading || mealTimes.loading || dishes.loading;

  return (
    <Section
      title="Diet plans"
      actions={canPrescribe && <Button variant="outline" size="sm" disabled={isLoading} onClick={() => setPrescribing(true)}><Salad /> Prescribe diet</Button>}
    >
      {diets.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          {error || `No diet plan.${canPrescribe ? '' : ' Only doctors can prescribe one.'}`}
        </p>
      ) : (
        <div className="divide-y">
          {diets.map((diet) => (
            <DietItem
              key={diet.id}
              diet={diet}
              today={today}
              isAdmitted={isHospitalized(patient.careStatus)}
              canStop={canPrescribe && isCurrent(diet, today)}
              onStop={() => setStopping(diet)}
              onPrint={() => print(<DietPrint diet={diet} patient={patient} today={today} />)}
            />
          ))}
        </div>
      )}
      {isPrescribing && (
        <PrescribeDialog patient={patient} plans={plans.data} mealTimes={mealTimes.data} dishes={dishes.data} onClose={() => setPrescribing(false)} />
      )}
      {stopping && (
        <ConfirmDialog
          destructive
          title={`Stop ${stopping.name}?`}
          description={stopping.isForKitchen ? "The kitchen won't make its meals from today on. Meals already delivered stay on the record." : 'It stays on the record as stopped.'}
          confirmLabel="Stop diet plan"
          onClose={() => setStopping(null)}
          onConfirm={() => void run(() => patientDietStore.stop(stopping.id), `${stopping.name} stopped.`)}
        />
      )}
      {printArea}
    </Section>
  );
}

function DietItem({ diet, today, isAdmitted, canStop, onStop, onPrint }: {
  diet: PatientDiet;
  today: string;
  isAdmitted: boolean;
  canStop: boolean;
  onStop: () => void;
  onPrint: () => void;
}) {
  const state = dietState(diet, today);
  const { times, days } = planTable(diet);
  return (
    <article className="flex flex-col gap-3 p-4 text-sm" aria-label={`Diet plan ${diet.name}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex flex-wrap items-center gap-2 font-medium">
            {diet.name}
            <StatusBadge tone={STATE[state].tone}>{state === 'ONGOING' ? progress(diet, today) : STATE[state].label}</StatusBadge>
            {isCurrent(diet, today) && <StatusBadge tone={diet.isForKitchen ? 'info' : 'neutral'}>{diet.isForKitchen ? 'Kitchen makes it' : 'At home'}</StatusBadge>}
          </h3>
          <p className="text-muted-foreground">{showDay(diet.startDate)} to {showDay(diet.endDate)} · {diet.doctorName}</p>
        </div>
        <div className="flex gap-1">
          {isCurrent(diet, today) && <Button variant="outline" size="sm" aria-label={`Print ${diet.name}`} onClick={onPrint}><Printer /> Print</Button>}
          {canStop && <Button variant="ghost" size="sm" aria-label={`Stop ${diet.name}`} onClick={onStop}><CircleStop /> Stop</Button>}
        </div>
      </div>
      {isAdmitted && isCurrent(diet, today) && !diet.isForKitchen && (
        <p className="rounded-md bg-warning/10 px-3 py-2">
          This plan was for home, so the kitchen doesn&apos;t have it. To have the meals made here, stop it and prescribe it again.
        </p>
      )}
      <details open={isCurrent(diet, today)}>
        <summary className="cursor-pointer text-muted-foreground">Meals for each day</summary>
        <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={`Meals of ${diet.name}`}>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Day</TableHead>{times.map((time) => <TableHead key={time}>{time}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {days.map(({ day, cells }) => (
                <TableRow key={day}>
                  <TableCell className="whitespace-nowrap">{day} · {showDay(addDays(diet.startDate, day - 1))}</TableCell>
                  {cells.map((cell, index) => <TableCell key={index} className="min-w-32 whitespace-normal">{cell || '–'}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
      {diet.advice && <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Advice:</span> {diet.advice}</p>}
    </article>
  );
}
