'use client';

import { Printer } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { CheckboxField, SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { PrintDetails, PrintDocument, PrintSection, PrintTable } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { isPendingSettlement } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import { useAction, useQuery } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';
import { invoiceTotal } from '../logic';
import { invoiceStore } from '../store';
import type { BillableCare, Invoice, LineItem, TherapyOption } from '../types';

const CATALOG: TherapyOption[] = [
  { name: 'Naadi Pariksha & Consultation', rate: 300 },
  { name: 'Panchakarma Therapy Package', rate: 3000 },
  { name: 'Shirodhara Session', rate: 2500 },
  { name: 'Abhyangam & Swedanam', rate: 1500 },
].map((service) => ({ ...service, id: `catalog-${service.name}`, source: 'CATALOG' }));

const NO_CARE: BillableCare = { care: { vitals: [], diets: [], therapies: [], soapNotes: [] }, options: [] };
const PAYMENT_MODES = ['UPI / QR', 'Cash', 'Card'];

export function InvoiceDialog({ hospitalId, patients, onClose, print }: {
  hospitalId: string;
  patients: Patient[];
  onClose: () => void;
  print: (document: ReactNode) => void;
}) {
  const { save } = useAction();
  // Patients with a bill to settle come first, and the first of them is chosen already.
  const sorted = useMemo(
    () =>
      [...patients].sort(
        (a, b) =>
          Number(isPendingSettlement(b.careStatus)) - Number(isPendingSettlement(a.careStatus)) ||
          a.fullName.localeCompare(b.fullName)
      ),
    [patients]
  );
  const [patientId, setPatientId] = useState(() => (sorted[0] && isPendingSettlement(sorted[0].careStatus) ? sorted[0].id : ''));
  const patient = patients.find((item) => item.id === patientId);
  const [typedName, setTypedName] = useState('');
  const { data: billable, loading, error } = useQuery<BillableCare>(
    patientId ? [hospitalId, 'billable', patientId] : null,
    () => invoiceStore.getBillable(patientId),
    NO_CARE
  );

  const therapies = billable.options.filter((option) => option.source === 'SCHEDULED_IPD');
  const meals = billable.options.filter((option) => option.source === 'DIET_LOG');
  // Until the user changes it, everything from the stay is on the bill.
  const [chosenIds, setChosenIds] = useState<string[] | null>(null);
  const selectedIds = chosenIds ?? therapies.map((option) => option.id);
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [typedTotal, setTypedTotal] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [insurancePart, setInsurancePart] = useState('');

  const items: LineItem[] = [...therapies, ...meals, ...CATALOG]
    .filter((option) => selectedIds.includes(option.id))
    .map(({ name, rate, therapyId }) => ({ description: name, amount: rate, therapyId }));
  if (customName.trim() && Number(customAmount) > 0) {
    items.push({ description: customName.trim(), amount: Number(customAmount) });
  }
  const total = typedTotal ?? String(invoiceTotal(items));
  const fromInsurer = patient?.insurance ? Number(insurancePart) || 0 : 0;
  const fromPatient = Math.round((Number(total) - fromInsurer) * 100) / 100;
  const waiting = Boolean(patientId) && (loading || Boolean(error));

  const choosePatient = (id: string) => {
    setPatientId(id);
    setChosenIds(null);
    setTypedTotal(null);
    setInsurancePart('');
  };
  const toggle = (id: string) => (checked: boolean) => {
    setChosenIds(checked ? [...selectedIds, id] : selectedIds.filter((item) => item !== id));
    setTypedTotal(null);
  };

  const create = () =>
    save(
      () =>
        invoiceStore.create({
          patientId: patientId || undefined,
          patientName: patient?.fullName ?? typedName,
          items,
          amount: Number(total),
          insuranceAmount: fromInsurer,
          paymentMode,
        }),
      ({ invoice, settled }) => `Invoice ${invoice.invoiceNo} saved${settled ? ' and the discharge bill settled' : ''}.${
          fromInsurer > 0 ? ' A claim is ready to send to the insurer.' : ''
        }`
    );

  const group = (title: string, options: TherapyOption[]) =>
    options.length > 0 && (
      <fieldset className="rounded-lg border px-3 py-2">
        <legend className="px-1 text-xs text-muted-foreground">{title}</legend>
        {options.map((option) => (
          <CheckboxField key={option.id} label={option.name} checked={selectedIds.includes(option.id)} onChange={toggle(option.id)}>
            <span className="text-sm tabular-nums">{formatRupees(option.rate)}</span>
          </CheckboxField>
        ))}
      </fieldset>
    );

  return (
    <FormDialog
      wide
      title="New invoice"
      submitLabel="Save invoice"
      disabled={waiting}
      onClose={onClose}
      onSubmit={create}
      extraActions={(saveWith, busy) => (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => saveWith(async () => print(<InvoicePrint invoice={(await create()).invoice} />))}
        >
          <Printer /> Save and print
        </Button>
      )}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Patient"
          value={patientId}
          onChange={choosePatient}
          options={[
            { value: '', label: 'Not registered' },
            ...sorted.map((item) => ({
              value: item.id,
              label: `${isPendingSettlement(item.careStatus) ? 'Bill due: ' : ''}${item.fullName} (${item.uhid})`,
            })),
          ]}
        />
        {!patient && <TextField label="Patient name" required value={typedName} onChange={setTypedName} />}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {group('From this stay', therapies)}
      {group('Meals', meals)}
      {group('Other services', CATALOG)}
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <TextField label="Another charge" placeholder="e.g. Room, 3 days" value={customName} onChange={(value) => { setCustomName(value); setTypedTotal(null); }} />
        <TextField label="Amount (₹)" type="number" min={0} step="0.01" value={customAmount} onChange={(value) => { setCustomAmount(value); setTypedTotal(null); }} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Total (₹)"
          type="number"
          min={0}
          step="0.01"
          required
          value={total}
          onChange={setTypedTotal}
          hint={typedTotal !== null && Number(typedTotal) !== invoiceTotal(items) ? `Items add up to ${formatRupees(invoiceTotal(items))}` : undefined}
        />
        {patient?.insurance && (
          <TextField
            label={`${patient.insurance.insurerName} pays (₹)`}
            type="number"
            min={0}
            max={Number(total) || undefined}
            step="0.01"
            value={insurancePart}
            onChange={setInsurancePart}
            hint={fromInsurer > 0 ? `Patient pays ${formatRupees(Math.max(0, fromPatient))} now. The rest becomes a claim.` : 'Leave empty if the patient pays everything.'}
          />
        )}
        {fromPatient > 0 && (
          <SelectField label={fromInsurer > 0 ? 'Patient pays by' : 'Paid by'} options={PAYMENT_MODES} value={paymentMode} onChange={setPaymentMode} />
        )}
      </div>
      {patient && !patient.insurance && (
        <p className="text-xs text-muted-foreground">Is an insurer paying? Add the insurance on the patient&apos;s record first.</p>
      )}
      {patient && !waiting && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => print(<CareSummaryPrint patient={patient} billable={billable} items={items} total={Number(total)} />)}
        >
          <Printer /> Print care and bill summary for the family
        </Button>
      )}
    </FormDialog>
  );
}

const itemRows = (items: LineItem[]) => items.map((item) => [item.description, formatRupees(item.amount)]);

export function InvoicePrint({ invoice }: { invoice: Invoice }) {
  const items = invoice.items?.length ? invoice.items : [{ description: invoice.serviceName, amount: invoice.amount }];
  return (
    <PrintDocument title="Invoice and receipt">
      <PrintDetails
        items={[
          ['Invoice', invoice.invoiceNo],
          ['Date', invoice.date],
          ['Patient', invoice.patientName],
          ['UHID', invoice.uhid],
          ['Paid by', invoice.paymentMode],
          ['Paid by patient', invoice.insuranceAmount > 0 && formatRupees(invoice.amount - invoice.insuranceAmount)],
          ['Claimed from insurer', invoice.insuranceAmount > 0 && formatRupees(invoice.insuranceAmount)],
        ]}
      />
      <PrintTable headers={['Description', 'Amount']} rows={itemRows(items)} total={['Total', formatRupees(invoice.amount)]} />
    </PrintDocument>
  );
}

function CareSummaryPrint({ patient, billable: { care }, items, total }: {
  patient: Patient;
  billable: BillableCare;
  items: LineItem[];
  total: number;
}) {
  return (
    <PrintDocument title="Care and bill summary">
      <PrintDetails items={[['Patient', patient.fullName], ['UHID', patient.uhid], ['Status', patient.careStatus]]} />
      {care.vitals.length > 0 && (
        <PrintSection title="Vitals">
          <PrintTable headers={['Time', 'BP', 'Temp', 'Pulse', 'SpO₂']} rows={care.vitals.map((entry) => [entry.date, entry.bp, entry.temp, entry.pulse, entry.spo2])} />
        </PrintSection>
      )}
      {care.therapies.length > 0 && (
        <PrintSection title="Therapies">
          <PrintTable headers={['Date', 'Therapy', 'Therapist', 'Price']} rows={care.therapies.map((entry) => [entry.date, entry.procedure, entry.therapist, formatRupees(entry.price)])} />
        </PrintSection>
      )}
      {care.diets.length > 0 && (
        <PrintSection title="Meals">
          <PrintTable headers={['Date', 'Meal', 'Details']} rows={care.diets.map((entry) => [entry.date, entry.meal, entry.directives])} />
        </PrintSection>
      )}
      <PrintSection title="Bill so far (not a receipt)">
        <PrintTable headers={['Description', 'Amount']} rows={itemRows(items)} total={['Estimated total', formatRupees(total)]} />
      </PrintSection>
    </PrintDocument>
  );
}
