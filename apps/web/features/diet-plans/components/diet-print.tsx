import { PrintDetails, PrintDocument, PrintSection, PrintSignature, PrintTable } from '@/components/print/print';
import type { Patient } from '@/features/patients/types';
import { addDays, daysBetween, parseDate } from '@/lib/dates';
import { planTable, type PatientDiet } from '../logic';

export const showDay = (isoDate: string) =>
  parseDate(isoDate)!.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** For the patient to follow. A plan already under way prints from today on. */
export function DietPrint({ diet, patient, today }: { diet: PatientDiet; patient: Patient; today: string }) {
  const { times, days } = planTable(diet, Math.max(1, daysBetween(diet.startDate, today) + 1));
  return (
    <PrintDocument title="Diet plan">
      <PrintDetails
        items={[
          ['Patient', patient.fullName],
          ['UHID', patient.uhid],
          ['Plan', diet.name],
          ['Dates', `${showDay(diet.startDate)} to ${showDay(diet.endDate)}`],
        ]}
      />
      <PrintTable
        headers={['Day', ...times]}
        rows={days.map(({ day, cells }) => [
          <span key="day" className="whitespace-nowrap">{day}<br />{showDay(addDays(diet.startDate, day - 1))}</span>,
          ...cells.map((cell) => cell || '–'),
        ])}
      />
      {diet.advice && <PrintSection title="Advice"><p className="whitespace-pre-wrap">{diet.advice}</p></PrintSection>}
      <PrintSignature name={diet.doctorName} />
    </PrintDocument>
  );
}
