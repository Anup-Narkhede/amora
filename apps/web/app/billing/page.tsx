'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { invoiceTotal, totalRevenue as sumRevenue } from '@/features/billing/logic';
import { createInvoice, loadBillableCare } from '@/features/billing/service';
import { invoiceStore } from '@/features/billing/store';
import type { Invoice, LineItem, TherapyOption } from '@/features/billing/types';
import type { CareRecord } from '@/features/ipd/types';
import { isPendingSettlement } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import type { Patient } from '@/features/patients/types';
import { useSession } from '@/features/session/useSession';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const DEFAULT_SERVICE = 'Panchakarma Therapy Package';

const SERVICE_CATALOG: TherapyOption[] = [
  { name: 'Naadi Pariksha & Consultation', rate: 300 },
  { name: DEFAULT_SERVICE, rate: 3000 },
  { name: 'Shirodhara Session', rate: 2500 },
  { name: 'Abhyangam & Swedanam', rate: 1500 },
].map((service) => ({ ...service, id: `cat-${service.name}`, source: 'CATALOG' }));

const NO_CARE: CareRecord = { vitals: [], therapies: [], diets: [] };

interface PreBill {
  patientName: string;
  uhid?: string;
  careStatus?: string;
  snapshot: CareRecord;
  items: LineItem[];
  total: number;
}

export default function BillingPage() {
  const router = useRouter();
  const session = useSession('billing');
  const hospitalId = session?.hospitalId ?? null;
  const activeHospitalId = hospitalId ?? '';
  const { data: invoices, error: loadError, reload: reloadInvoices } = useCollection(hospitalId, invoiceStore);
  const { data: patients, reload: reloadPatients } = useCollection(hospitalId, patientStore);

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [printInvoice, setPrintInvoice] = useState<Invoice | null>(null);
  const [printPreBillData, setPrintPreBillData] = useState<PreBill | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionNotice, setNoticeMsg] = useState('');
  const noticeMsg = actionNotice || loadError;

  // New Invoice Form States
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [careSnapshot, setCareSnapshot] = useState<CareRecord>(NO_CARE);
  const [scheduledTherapies, setScheduledTherapies] = useState<TherapyOption[]>([]);
  const [selectedServices, setSelectedServices] = useState<string[]>([DEFAULT_SERVICE]);
  const [customServiceName, setCustomServiceName] = useState('');
  const [customServiceAmount, setCustomServiceAmount] = useState('');
  const [amount, setAmount] = useState('3000');
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [paymentMode, setPaymentMode] = useState('UPI / QR');
  const latestSelection = useRef(0);

  const availableOptions = useMemo(() => [...scheduledTherapies, ...SERVICE_CATALOG], [scheduledTherapies]);

  // Patients with a bill to settle come first.
  const sortedPatients = useMemo(
    () =>
      [...patients].sort(
        (a, b) =>
          Number(isPendingSettlement(b.careStatus)) - Number(isPendingSettlement(a.careStatus)) ||
          a.fullName.localeCompare(b.fullName)
      ),
    [patients]
  );

  const computedItems = useMemo<LineItem[]>(() => {
    const items = selectedServices.flatMap((name) => {
      const option = availableOptions.find((candidate) => candidate.name === name);
      return option ? [{ description: option.name, amount: option.rate }] : [];
    });
    const customName = customServiceName.trim();
    const customAmount = Number(customServiceAmount);
    if (customName && Number.isFinite(customAmount) && customAmount > 0) {
      items.push({ description: customName, amount: customAmount });
    }
    return items;
  }, [selectedServices, availableOptions, customServiceName, customServiceAmount]);

  const computedTotal = invoiceTotal(computedItems);

  useEffect(() => {
    if (!amountManuallyEdited) setAmount(String(computedTotal));
  }, [computedTotal, amountManuallyEdited]);

  const selectPatient = async (patient: Patient | null) => {
    const selection = ++latestSelection.current;
    setSelectedPatientId(patient?.id ?? '');
    setPatientName(patient?.fullName ?? '');
    setAmountManuallyEdited(false);
    setCareSnapshot(NO_CARE);
    setScheduledTherapies([]);
    setSelectedServices([DEFAULT_SERVICE]);
    if (!patient) return;
    try {
      const { care, options } = await loadBillableCare(patient);
      if (selection !== latestSelection.current) return;
      setCareSnapshot(care);
      setScheduledTherapies(options);
      const therapies = options.filter((option) => option.source === 'SCHEDULED_IPD');
      if (therapies.length > 0) setSelectedServices(therapies.map((therapy) => therapy.name));
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const openInvoiceModalWithDefaults = () => {
    setErrorMsg('');
    setCustomServiceName('');
    setCustomServiceAmount('');
    setPaymentMode('UPI / QR');
    void selectPatient(sortedPatients.find((patient) => isPendingSettlement(patient.careStatus)) ?? null);
    setShowInvoiceModal(true);
  };

  const handleSelectPatient = (id: string) =>
    void selectPatient(patients.find((patient) => patient.id === id) ?? null);

  const toggleServiceSelection = (name: string) => {
    setAmountManuallyEdited(false);
    setSelectedServices((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  /** The chosen patient, or a registered one whose name was typed in full. */
  const matchedPatient =
    patients.find((patient) => patient.id === selectedPatientId) ??
    patients.find((patient) => patient.fullName.trim().toLowerCase() === patientName.trim().toLowerCase());

  const handlePrintPreBillForRelative = () => {
    const total = Number(amount) || computedTotal;
    setPrintInvoice(null);
    setPrintPreBillData({
      patientName: matchedPatient?.fullName || patientName.trim() || 'Patient',
      uhid: matchedPatient?.uhid,
      careStatus: matchedPatient?.careStatus,
      snapshot: careSnapshot,
      items: computedItems.length > 0 ? computedItems : [{ description: 'Estimated Bill Total', amount: total }],
      total,
    });
    setTimeout(() => {
      window.print();
      setPrintPreBillData(null);
    }, 150);
  };

  const handleSaveInvoice = async (shouldPrint: boolean) => {
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const { invoice, settled } = await createInvoice({
        patientName,
        patient: matchedPatient,
        items: computedItems,
        amount: Number(amount),
        paymentMode,
      });
      await Promise.all([reloadInvoices(), reloadPatients()]);
      setShowInvoiceModal(false);
      if (shouldPrint) {
        handlePrintExistingInvoice(invoice);
      } else {
        setNoticeMsg(
          `Invoice ${invoice.invoiceNo} saved for ${invoice.patientName}${
            settled ? ' and discharge settlement updated' : ''
          }.`
        );
      }
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handlePrintExistingInvoice = (invoice: Invoice) => {
    setPrintPreBillData(null);
    setPrintInvoice(invoice);
    setTimeout(() => {
      window.print();
      setPrintInvoice(null);
    }, 150);
  };

  const totalRevenue = sumRevenue(invoices);
  const pendingSettlementCount = patients.filter((patient) => isPendingSettlement(patient.careStatus)).length;

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6 print:bg-white print:text-black print:p-0">
      <style jsx global>{`
        @media print {
          body,
          html {
            background-color: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Printable Pre-Payment Care & Bill Summary for Patient Relatives */}
      {printPreBillData && (
        <div className="hidden print:block p-8 space-y-4 text-black text-xs">
          <div className="border-b-2 border-emerald-800 pb-3 flex justify-between items-start">
            <div>
              <h1 className="text-lg font-black uppercase text-emerald-900">
                Patient Care, Vitals, Schedule & Pre-Bill Summary
              </h1>
              <p className="text-slate-600">Facility ID: {activeHospitalId}</p>
            </div>
            <div className="text-right font-mono">
              <p>
                <strong>Patient:</strong> {printPreBillData.patientName}
              </p>
              <p>
                <strong>UHID:</strong> {printPreBillData.uhid || 'N/A'}
              </p>
              <p>
                <strong>Status:</strong> {printPreBillData.careStatus || 'Active Care'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 border-b border-slate-300 pb-3">
            <h2 className="font-bold uppercase text-emerald-900">1. Recorded Vitals</h2>
            {printPreBillData.snapshot.vitals.length === 0 ? (
              <p className="text-slate-600">No shift vitals logged for this patient.</p>
            ) : (
              printPreBillData.snapshot.vitals.map((v, idx) => (
                <p key={`pv-${idx}`} className="font-mono">
                  {v.date || 'Entry'} — BP: {v.bp || 'N/A'} | Temp: {v.temp || 'N/A'} | Pulse:{' '}
                  {v.pulse || 'N/A'} | SpO2: {v.spo2 || 'N/A'}
                </p>
              ))
            )}
          </div>

          <div className="space-y-1.5 border-b border-slate-300 pb-3">
            <h2 className="font-bold uppercase text-emerald-900">2. Hospital Therapy Schedule</h2>
            {printPreBillData.snapshot.therapies.length === 0 ? (
              <p className="text-slate-600">No IPD therapies scheduled.</p>
            ) : (
              printPreBillData.snapshot.therapies.map((t, idx) => (
                <p key={`pt-${idx}`}>
                  {t.date || ''} — <strong>{t.procedure}</strong> ({t.therapist || 'Assigned Staff'})
                  — ₹{Number(t.price || 0).toLocaleString()} [{t.status || 'Scheduled'}]
                </p>
              ))
            )}
          </div>

          <div className="space-y-1.5 border-b border-slate-300 pb-3">
            <h2 className="font-bold uppercase text-emerald-900">3. Food / Pathya Aahar Given</h2>
            {printPreBillData.snapshot.diets.length === 0 ? (
              <p className="text-slate-600">No kitchen diet entries recorded.</p>
            ) : (
              printPreBillData.snapshot.diets.map((d, idx) => (
                <p key={`pd-${idx}`}>
                  {d.date || ''} — <strong>{d.meal || 'Meal'}</strong>: {d.directives || 'As advised'}
                </p>
              ))
            )}
          </div>

          <div className="space-y-1.5">
            <h2 className="font-bold uppercase text-emerald-900">4. Selected Bill Items</h2>
            {printPreBillData.items.map((item, idx) => (
              <div key={`pi-${idx}`} className="flex justify-between">
                <span>{item.description}</span>
                <span className="font-mono">₹{Number(item.amount).toLocaleString()}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-300">
              <span>Estimated Total Payable</span>
              <span>₹{Number(printPreBillData.total).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice View */}
      {printInvoice && !printPreBillData && (
        <div className="hidden print:block p-8 space-y-4 text-black">
          <div className="border-b-2 border-emerald-800 pb-3 flex justify-between items-start">
            <div>
              <h1 className="text-xl font-black uppercase text-emerald-900">Tax / Clinic Receipt</h1>
              <p className="text-xs text-slate-600">Facility ID: {activeHospitalId}</p>
            </div>
            <div className="text-right text-xs font-mono">
              <p>
                <strong>Invoice No:</strong> {printInvoice.invoiceNo}
              </p>
              <p>
                <strong>Date:</strong> {printInvoice.date}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs border-b border-slate-300 pb-3">
            <div>
              <strong>Patient Name:</strong> {printInvoice.patientName}
            </div>
            <div>
              <strong>Payment Mode:</strong> {printInvoice.paymentMode}
            </div>
            <div>
              <strong>UHID:</strong> {printInvoice.uhid || 'N/A'}
            </div>
            <div>
              <strong>Status:</strong> {printInvoice.status}
            </div>
          </div>

          <div className="space-y-1 text-xs border-b border-slate-300 pb-3">
            {(printInvoice.items && printInvoice.items.length > 0
              ? printInvoice.items
              : [{ description: printInvoice.serviceName, amount: printInvoice.amount }]
            ).map((line, i) => (
              <div key={`${printInvoice.id}-${i}`} className="flex justify-between">
                <span>{line.description}</span>
                <span className="font-mono">₹{Number(line.amount).toLocaleString()}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center text-base font-bold pt-2">
            <span>Total Amount Paid</span>
            <span>₹{Number(printInvoice.amount).toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
            {pendingSettlementCount > 0 && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-950/80 px-2.5 py-1 rounded border border-amber-800">
                {pendingSettlementCount} Pending Discharge Bill
                {pendingSettlementCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mt-1">
            💳 Financials & Billing Ledger
          </h1>
          <p className="text-xs text-slate-400">
            Track revenue, clinic invoices, and payment histories isolated for this facility.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors"
          >
            &larr; Dashboard
          </button>
          <button
            type="button"
            onClick={openInvoiceModalWithDefaults}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg transition-colors"
          >
            + Generate Invoice
          </button>
        </div>
      </div>

      {noticeMsg && (
        <div className="no-print p-3 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
          {noticeMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Total Revenue Collected</p>
          <p className="text-3xl font-black text-emerald-400">₹{totalRevenue.toLocaleString()}</p>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Invoices Generated</p>
          <p className="text-3xl font-black text-white">{invoices.length}</p>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Naadi Pariksha Fee Standard</p>
          <p className="text-3xl font-black text-sky-400">
            ₹300 <span className="text-xs font-normal text-slate-400">Verified</span>
          </p>
        </div>
      </div>

      {/* Invoice Directory Table */}
      <div className="no-print bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl text-xs">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-3 flex items-center gap-2">
          <span>🧾</span> Tenant Invoice Ledger ({invoices.length})
        </h2>

        <div className="border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[#1e293b] text-slate-300 border-b border-slate-800">
              <tr>
                <th className="p-3">Invoice No.</th>
                <th className="p-3">Patient Name</th>
                <th className="p-3">Service Description</th>
                <th className="p-3">Amount (₹)</th>
                <th className="p-3">Mode</th>
                <th className="p-3">Status</th>
                <th className="p-3">Date</th>
                <th className="p-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 italic">
                    No invoices generated yet for this facility. Click{' '}
                    <span className="text-emerald-400 font-bold">"+ Generate Invoice"</span> to begin.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-bold font-mono text-emerald-400">{inv.invoiceNo}</td>
                    <td className="p-3 font-bold text-white capitalize">{inv.patientName}</td>
                    <td className="p-3 text-slate-300">{inv.serviceName}</td>
                    <td className="p-3 font-mono font-bold text-white">
                      ₹{Number(inv.amount).toLocaleString()}
                    </td>
                    <td className="p-3 text-slate-300">{inv.paymentMode}</td>
                    <td className="p-3">
                      <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase">
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-400">{inv.date}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => handlePrintExistingInvoice(inv)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-2.5 py-1 rounded-lg font-bold transition-colors"
                      >
                        Print
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Invoice Modal */}
      {showInvoiceModal && (
        <div className="no-print fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 w-full max-w-2xl shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Generate New Tenant Invoice & Pre-Payment Care Review
              </h3>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-950/80 border border-rose-700 text-rose-200 text-xs rounded-xl font-semibold">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveInvoice(false);
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Select Registered / Discharged Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => handleSelectPatient(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                >
                  <option value="">-- Choose patient (or type custom name below) --</option>
                  {sortedPatients.map((p) => {
                    const pending = isPendingSettlement(p.careStatus);
                    return (
                      <option key={p.id} value={p.id}>
                        {pending ? '⚠️ [PENDING BILL] ' : ''}
                        {p.fullName} {p.uhid ? `(${p.uhid})` : ''}
                        {p.careStatus ? ` — ${p.careStatus}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Patient Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Patient3 or Ramesh Patil"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold"
                />
              </div>

              {/* Relative Pre-Payment Review: Vitals, Schedule & Food Given */}
              {selectedPatientId && (
                <div className="bg-[#070b14] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-sky-400">
                      Relative Pre-Payment Summary (Vitals, Schedule & Food)
                    </span>
                    <button
                      type="button"
                      onClick={handlePrintPreBillForRelative}
                      className="px-3 py-1 bg-sky-700 hover:bg-sky-600 text-white rounded-lg font-bold text-[11px]"
                    >
                      🖨️ Print Care & Pre-Bill Summary
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="bg-[#0b1120] border border-slate-800/80 rounded-lg p-2.5 space-y-1">
                      <p className="font-bold text-slate-300 uppercase text-[10px]">
                        Vitals ({careSnapshot.vitals.length})
                      </p>
                      {careSnapshot.vitals.length === 0 ? (
                        <p className="text-slate-500 italic">No vitals recorded</p>
                      ) : (
                        careSnapshot.vitals.slice(0, 3).map((v, i) => (
                          <p key={`v-${i}`} className="font-mono text-slate-300">
                            BP {v.bp || '-'} • {v.temp || '-'} • P {v.pulse || '-'} • SpO2 {v.spo2 || '-'}
                          </p>
                        ))
                      )}
                    </div>

                    <div className="bg-[#0b1120] border border-slate-800/80 rounded-lg p-2.5 space-y-1">
                      <p className="font-bold text-slate-300 uppercase text-[10px]">
                        Hospital Schedule ({careSnapshot.therapies.length})
                      </p>
                      {careSnapshot.therapies.length === 0 ? (
                        <p className="text-slate-500 italic">No therapies scheduled</p>
                      ) : (
                        careSnapshot.therapies.map((t, i) => (
                          <p key={`t-${i}`} className="text-emerald-300">
                            {t.procedure} (₹{Number(t.price || 0).toLocaleString()})
                          </p>
                        ))
                      )}
                    </div>

                    <div className="bg-[#0b1120] border border-slate-800/80 rounded-lg p-2.5 space-y-1">
                      <p className="font-bold text-slate-300 uppercase text-[10px]">
                        Food Given ({careSnapshot.diets.length})
                      </p>
                      {careSnapshot.diets.length === 0 ? (
                        <p className="text-slate-500 italic">No kitchen diet logged</p>
                      ) : (
                        careSnapshot.diets.map((d, i) => (
                          <p key={`d-${i}`} className="text-amber-300">
                            {d.meal}: {d.directives}
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-bold mb-1.5">
                  Select Therapies, Food / Diet & Procedures (Multiple Allowed) *
                </label>
                <div className="space-y-1.5 bg-[#070b14] border border-slate-800 rounded-xl p-3">
                  {availableOptions.map((svc) => {
                    const checked = selectedServices.includes(svc.name);
                    return (
                      <label
                        key={svc.id}
                        className="flex items-center justify-between gap-2 cursor-pointer py-1 px-1.5 rounded-lg hover:bg-slate-800/60"
                      >
                        <span className="flex flex-wrap items-center gap-2 text-slate-200 font-medium">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleServiceSelection(svc.name)}
                            className="rounded border-slate-600 text-emerald-500 focus:ring-0"
                          />
                          <span>{svc.name}</span>
                          {svc.source === 'SCHEDULED_IPD' && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                              IPD Scheduled
                            </span>
                          )}
                          {svc.source === 'DIET_LOG' && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                              Food Log
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-bold text-emerald-400">
                          ₹{svc.rate.toLocaleString()}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-slate-300 font-bold mb-1">
                    Additional Food / Room / Custom Item (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kitchen Meal Charges / IPD Room"
                    value={customServiceName}
                    onChange={(e) => {
                      setAmountManuallyEdited(false);
                      setCustomServiceName(e.target.value);
                    }}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Item ₹</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={customServiceAmount}
                    onChange={(e) => {
                      setAmountManuallyEdited(false);
                      setCustomServiceAmount(e.target.value);
                    }}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Total Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => {
                      setAmountManuallyEdited(true);
                      setAmount(e.target.value);
                    }}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                  >
                    <option value="UPI / QR">UPI / QR</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  className="px-3.5 py-2 bg-slate-800 text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold uppercase"
                >
                  Save Invoice
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveInvoice(true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold uppercase shadow"
                >
                  Save & Print
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}