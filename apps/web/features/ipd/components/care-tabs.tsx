'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { DataTable, type Column } from '@/components/app/data-table';
import { SelectField, TextAreaField, TextField } from '@/components/app/fields';
import { Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useAction, useForm } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';
import { careStore } from '../store';
import type { Diet, SoapNote, Therapy, Vitals } from '../types';

/** A form for adding an entry beside the entries so far. */
function EntryPanel<T extends { id: string }>({
  formTitle, listTitle, locked, form, onSubmit, submitLabel, pending, rows, columns, empty,
}: {
  formTitle: string;
  listTitle: string;
  /** Why this user can't add entries, if so. */
  locked?: string;
  form: ReactNode;
  onSubmit: () => void;
  submitLabel: string;
  pending: boolean;
  rows: T[];
  columns: Column<T>[];
  empty: string;
}) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
      <Section title={formTitle} padded>
        {locked ? (
          <p className="text-sm text-muted-foreground">{locked}</p>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            {form}
            <Button type="submit" disabled={pending}>{pending && <Spinner />}{submitLabel}</Button>
          </form>
        )}
      </Section>
      <Section title={listTitle}>
        <DataTable label={listTitle} rows={rows} rowKey={(row) => row.id} columns={columns} empty={empty} />
      </Section>
    </div>
  );
}

const VIEW_ONLY = 'You can view this chart but not add to it.';
const BLANK_VITALS = { bp: '', temp: '', pulse: '', spo2: '' };

export function VitalsTab({ patientId, entries, canEdit }: { patientId: string; entries: Vitals[]; canEdit: boolean }) {
  const { run, pending } = useAction();
  const { values, setValues, bind } = useForm(BLANK_VITALS);
  return (
    <EntryPanel
      formTitle="Record vitals"
      listTitle="Vitals"
      locked={canEdit ? undefined : VIEW_ONLY}
      submitLabel="Save vitals"
      pending={pending}
      onSubmit={async () => {
        if (await run(() => careStore.addVitals(patientId, values), 'Vitals recorded.')) setValues(BLANK_VITALS);
      }}
      form={
        <div className="grid grid-cols-2 gap-4">
          <TextField label="BP (mmHg)" placeholder="120/80" {...bind('bp')} />
          <TextField label="Temp (°F)" inputMode="decimal" {...bind('temp')} />
          <TextField label="Pulse (bpm)" inputMode="numeric" {...bind('pulse')} />
          <TextField label="SpO₂ (%)" inputMode="numeric" {...bind('spo2')} />
        </div>
      }
      rows={entries}
      empty="No vitals recorded yet."
      columns={[
        { header: 'Time', primary: true, cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.date}</span> },
        { header: 'BP', cell: (entry) => entry.bp },
        { header: 'Temp', cell: (entry) => entry.temp },
        { header: 'Pulse', cell: (entry) => entry.pulse },
        { header: 'SpO₂', cell: (entry) => entry.spo2 },
        { header: 'By', cell: (entry) => entry.nurse },
      ]}
    />
  );
}

const MEALS = ['Breakfast (Pratashahara)', 'Lunch (Madhyahna Bhojana)', 'Evening Soup (Yusha)', 'Dinner (Ratri Bhojana)'];

export function MealsTab({ patientId, entries, canEdit }: { patientId: string; entries: Diet[]; canEdit: boolean }) {
  const { run, pending } = useAction();
  const { values, setValues, bind } = useForm({ meal: MEALS[0], directives: '' });
  return (
    <EntryPanel
      formTitle="Order a meal"
      listTitle="Meals"
      locked={canEdit ? undefined : VIEW_ONLY}
      submitLabel="Send to kitchen"
      pending={pending}
      onSubmit={async () => {
        if (await run(() => careStore.addDiet(patientId, values), 'Meal sent to the kitchen.')) {
          setValues({ ...values, directives: '' });
        }
      }}
      form={
        <>
          <SelectField label="Meal" options={MEALS} {...bind('meal')} />
          <TextAreaField label="Instructions" required rows={3} placeholder="e.g. Mung Yusha with Laja Manda" {...bind('directives')} />
        </>
      }
      rows={entries}
      empty="No meals ordered yet."
      columns={[
        { header: 'Meal', primary: true, cell: (entry) => entry.meal },
        { header: 'Instructions', cell: (entry) => <span className="max-md:text-right">{entry.directives}</span> },
        { header: 'Date', cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.date}</span> },
        {
          header: 'Status',
          cell: (entry) => <StatusBadge tone={entry.status === 'Delivered' ? 'success' : 'info'}>{entry.status}</StatusBadge>,
        },
      ]}
    />
  );
}

const PROCEDURES = [
  'Nasya — ₹700 (45 Mins)',
  'Abhyanga & Swedana — ₹1200 (60 Mins)',
  'Shirodhara — ₹1500 (45 Mins)',
  'Basti Karma — ₹1000 (30 Mins)',
];

export function TherapiesTab({ patientId, entries, canEdit, therapists }: {
  patientId: string;
  entries: Therapy[];
  canEdit: boolean;
  therapists: string[];
}) {
  const { run, pending } = useAction();
  const [procedure, setProcedure] = useState(PROCEDURES[0]);
  const [chosenTherapist, setTherapist] = useState('');
  const therapist = therapists.includes(chosenTherapist) ? chosenTherapist : therapists[0];
  return (
    <EntryPanel
      formTitle="Add a therapy"
      listTitle="Therapies"
      locked={canEdit ? undefined : VIEW_ONLY}
      submitLabel="Add therapy"
      pending={pending}
      onSubmit={() =>
        void run(() => careStore.addTherapy(patientId, { procedure, therapist }), 'Therapy added to the chart and the bill.')
      }
      form={
        <>
          <SelectField label="Procedure" options={PROCEDURES} value={procedure} onChange={setProcedure} />
          <SelectField label="Therapist" options={therapists} value={therapist} onChange={setTherapist} />
        </>
      }
      rows={entries}
      empty="No therapies yet."
      columns={[
        { header: 'Procedure', primary: true, cell: (entry) => entry.procedure },
        { header: 'Therapist', cell: (entry) => <span className="max-md:text-right">{entry.therapist}</span> },
        { header: 'Date', cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.date}</span> },
        { header: 'Price', cell: (entry) => <span className="whitespace-nowrap tabular-nums">{formatRupees(entry.price)}</span> },
        {
          header: 'Bill',
          cell: (entry) => <StatusBadge tone={entry.isBilled ? 'success' : 'warning'}>{entry.isBilled ? 'Billed' : 'Not billed'}</StatusBadge>,
        },
      ]}
    />
  );
}

export function NotesTab({ patientId, entries, canWrite }: { patientId: string; entries: SoapNote[]; canWrite: boolean }) {
  const { run, pending } = useAction();
  const [note, setNote] = useState('');
  return (
    <EntryPanel
      formTitle="Add a round note"
      listTitle="Round notes"
      locked={canWrite ? undefined : 'Only doctors can write round notes.'}
      submitLabel="Save note"
      pending={pending}
      onSubmit={async () => {
        if (await run(() => careStore.addSoapNote(patientId, { note }), 'Round note saved.')) setNote('');
      }}
      form={<TextAreaField label="SOAP note" required rows={6} value={note} onChange={setNote} />}
      rows={entries}
      empty="No round notes yet."
      columns={[
        { header: 'Note', primary: true, cell: (entry) => <span className="font-normal whitespace-pre-wrap">{entry.note}</span> },
        { header: 'Doctor', cell: (entry) => entry.physician },
        { header: 'Time', cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.date}</span> },
      ]}
    />
  );
}
