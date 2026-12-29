'use client';

import { Printer } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { CheckboxField, SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { PrintDetails, PrintDocument, PrintSection, PrintTable } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { chargeLabel } from '@/features/menus/logic';
import { MEAL_STOPPED } from '@/features/ipd/logic';
import { isPendingSettlement } from '@/features/patients/logic';
import type { Patient } from '@/features/patients/types';
import { treatmentStore } from '@/features/treatments/store';
import { useAction, useCollection, useQuery } from '@/lib/hooks';
import { formatRupees, parsePrice } from '@/lib/money';
import { splitGst } from '../gst';
import { priceItems } from '../logic';
import { invoiceStore } from '../store';
import { GST_OPTIONS } from './gst-options';
import type { BillableCare, Invoice, LineItem, PricedItem, TherapyOption } from '../types';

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
  const [chosenPatientId, setChosenPatientId] = useState<string | null>(null);
  const [typedName, setTypedName] = useState('');
  // Follows the list until the user makes a choice: just after a discharge, it may still be refreshing.
  const firstDue = sorted[0] && isPendingSettlement(sorted[0].careStatus) && !typedName ? sorted[0].id : '';
  const patientId = chosenPatientId ?? firstDue;
  const patient = patients.find((item) => item.id === patientId);
  const { data: billable, loading, error } = useQuery<BillableCare>(
    patientId ? [hospitalId, 'billable', patientId] : null,
    () => invoiceStore.getBillable(patientId),
    NO_CARE
  );

  const { data: treatments, loading: treatmentsLoading } = useCollection(hospitalId, treatmentStore);
  const services: TherapyOption[] = treatments.map((item) => ({
    id: `treatment-${item.id}`,
    name: item.treatmentName,
    rate: parsePrice(item.price),
    gstRate: item.gstRate,
    sacCode: item.sacCode,
    source: 'CATALOG',
  }));

  const therapies = billable.options.filter((option) => option.source === 'SCHEDULED_IPD');
  const chargedMeals = billable.options.filter((option) => option.source === 'CHARGED_MEAL');
  const meals = billable.options.filter((option) => option.source === 'DIET_LOG');
  // Until the user changes it, everything from the stay is on the bill.
  const [chosenIds, setChosenIds] = useState<string[] | null>(null);
  const selectedIds = chosenIds ?? [...therapies, ...chargedMeals].map((option) => option.id);
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [customGst, setCustomGst] = useState('0');
  const [discount, setDiscount] = useState('');
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [insurancePart, setInsurancePart] = useState('');

  const items: LineItem[] = [...therapies, ...chargedMeals, ...meals, ...services]
    .filter((option) => selectedIds.includes(option.id))
    .map(({ name, rate, therapyId, mealId, gstRate, sacCode }) => ({ description: name, amount: rate, therapyId, mealId, gstRate, sacCode }));
  if (customName.trim() && Number(customAmount) > 0) {
    items.push({ description: customName.trim(), amount: Number(customAmount), gstRate: Number(customGst) });
  }
  const bill = priceItems(items, Number(discount) || 0);
  const total = bill.amount;
  const fromInsurer = patient?.insurance ? Number(insurancePart) || 0 : 0;
  const fromPatient = Math.round((total - fromInsurer) * 100) / 100;
  const waiting = treatmentsLoading || (Boolean(patientId) && (loading || Boolean(error)));

  const choosePatient = (id: string) => {
    setChosenPatientId(id);
    setChosenIds(null);
    setDiscount('');
    setInsurancePart('');
  };
  const toggle = (id: string) => (checked: boolean) =>
    setChosenIds(checked ? [...selectedIds, id] : selectedIds.filter((item) => item !== id));

  const create = () =>
    save(
      () =>
        invoiceStore.create({
          patientId: patientId || undefined,
          patientName: patient?.fullName ?? typedName,
          items,
          discount: Number(discount) || 0,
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
            <span className="text-sm tabular-nums">{formatRupees(option.rate)}{option.gstRate ? ` + ${option.gstRate}% GST` : ''}</span>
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
      {group('Meals charged separately', chargedMeals)}
      {group('Meals included in the stay', meals)}
      {group('Price list', services)}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_9rem_9rem]">
        <TextField label="Another charge" className="col-span-2 sm:col-span-1" placeholder="e.g. Room, 3 days" value={customName} onChange={setCustomName} />
        <TextField label="Amount (₹)" type="number" min={0} step="0.01" value={customAmount} onChange={setCustomAmount} />
        <SelectField label="GST" options={GST_OPTIONS} value={customGst} onChange={setCustomGst} />
      </div>
      <dl aria-label="Bill total" className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-muted/60 px-4 py-3 text-sm tabular-nums">
        {(bill.discount > 0 || bill.taxAmount > 0) && (
          <>
            <dt className="text-muted-foreground">Services</dt><dd className="text-right">{formatRupees(bill.subtotal)}</dd>
          </>
        )}
        {bill.discount > 0 && (
          <>
            <dt className="text-muted-foreground">Discount</dt><dd className="text-right">−{formatRupees(bill.discount)}</dd>
          </>
        )}
        {bill.taxAmount > 0 && (
          <>
            <dt className="text-muted-foreground">GST</dt><dd className="text-right">{formatRupees(bill.taxAmount)}</dd>
          </>
        )}
        <dt className="font-medium">Total</dt><dd className="text-right text-base font-semibold">{formatRupees(total)}</dd>
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Discount (₹)" type="number" min={0} step="0.01" hint="Taken off before GST." value={discount} onChange={setDiscount} />
        {patient?.insurance && (
          <TextField
            label={`${patient.insurance.insurerName} pays (₹)`}
            type="number"
            min={0}
            max={total || undefined}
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
          onClick={() => print(<CareSummaryPrint patient={patient} billable={billable} bill={bill} />)}
        >
          <Printer /> Print care and bill summary for the family
        </Button>
      )}
    </FormDialog>
  );
}

/** Lines of a printed bill. The GST columns appear only when GST is charged. */
function BillTable({ items, discount, taxAmount, amount, totalLabel }: {
  items: PricedItem[];
  discount: number;
  taxAmount: number;
  amount: number;
  totalLabel: string;
}) {
  const { cgst, sgst } = splitGst(taxAmount);
  if (taxAmount === 0) {
    const rows = items.map((item) => [item.description, formatRupees(item.amount)]);
    if (discount > 0) rows.push(['Discount', `−${formatRupees(discount)}`]);
    return <PrintTable headers={['Description', 'Amount']} rows={rows} total={[totalLabel, formatRupees(amount)]} />;
  }
  const rows = items.map((item) => [
    item.description, item.sacCode, formatRupees(item.taxable), item.gstRate > 0 ? `${item.gstRate}%` : 'Exempt', formatRupees(item.tax), formatRupees(item.taxable + item.tax),
  ]);
  return (
    <>
      <PrintTable headers={['Description', 'SAC', 'Taxable value', 'GST', 'GST amount', 'Total']} rows={rows} total={[totalLabel, formatRupees(amount)]} />
      <p>
        CGST {formatRupees(cgst)}, SGST {formatRupees(sgst)}.{discount > 0 && ` A discount of ${formatRupees(discount)} is already taken off.`}
      </p>
    </>
  );
}

export function InvoicePrint({ invoice }: { invoice: Invoice }) {
  return (
    <PrintDocument title={invoice.taxAmount > 0 ? 'Tax invoice' : 'Bill and receipt'}>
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
      <BillTable {...invoice} totalLabel="Total" />
    </PrintDocument>
  );
}

function CareSummaryPrint({ patient, billable: { care }, bill }: {
  patient: Patient;
  billable: BillableCare;
  bill: ReturnType<typeof priceItems>;
}) {
  const meals = care.diets.filter((entry) => entry.status !== MEAL_STOPPED);
  return (
    <PrintDocument title="Care and bill summary">
      <PrintDetails items={[['Patient', patient.fullName], ['UHID', patient.uhid], ['Status', patient.careStatus]]} />
      {care.vitals.length > 0 && (
        <PrintSection title="Vitals">
          <PrintTable headers={['Time', 'BP', 'Temp', 'Pulse', 'Weight', 'SpO₂', 'Breathing']} rows={care.vitals.map((entry) => [entry.date, entry.bp, entry.temp, entry.pulse, entry.weight, entry.spo2, entry.respRate])} />
        </PrintSection>
      )}
      {care.therapies.length > 0 && (
        <PrintSection title="Therapies">
          <PrintTable headers={['Date', 'Therapy', 'Therapist', 'Price']} rows={care.therapies.map((entry) => [entry.date, entry.procedure, entry.therapist, formatRupees(entry.price)])} />
        </PrintSection>
      )}
      {meals.length > 0 && (
        <PrintSection title="Meals">
          <PrintTable headers={['Date', 'Meal', 'Details', 'Charge']} rows={meals.map((entry) => [entry.date, entry.meal, entry.directives, chargeLabel(entry)])} />
        </PrintSection>
      )}
      <PrintSection title="Bill so far (not a receipt)">
        <BillTable {...bill} totalLabel="Estimated total" />
      </PrintSection>
    </PrintDocument>
  );
}
