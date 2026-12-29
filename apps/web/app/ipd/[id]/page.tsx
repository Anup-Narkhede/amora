'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createDiet, createSoapNote, createVitals } from '@/features/ipd/logic';
import { dischargePatient, scheduleTherapy } from '@/features/ipd/service';
import { dietStore, loadCareRecord, soapNoteStore, vitalsStore } from '@/features/ipd/store';
import type { CareRecord, SoapNote } from '@/features/ipd/types';
import { patientStore } from '@/features/patients/store';
import type { Patient } from '@/features/patients/types';
import { can, displayName, isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { therapistOptions as listTherapists } from '@/features/staff/logic';
import { staffStore } from '@/features/staff/store';
import { errorMessage } from '@/lib/errors';
import { useCollection, useQuery } from '@/lib/hooks';

type Notice = { type: 'success' | 'error' | 'warn'; text: string };

interface IpdChart extends CareRecord {
  patient: Patient | null;
  soapNotes: SoapNote[];
}

const EMPTY_CHART: IpdChart = { patient: null, vitals: [], diets: [], therapies: [], soapNotes: [] };

async function loadIpdChart(patientId: string): Promise<IpdChart> {
  const patient = await patientStore.get(patientId);
  if (!patient) return EMPTY_CHART;
  const [care, soapNotes] = await Promise.all([loadCareRecord(patient), soapNoteStore(patient).list()]);
  return { patient, ...care, soapNotes };
}

export default function IpdCommandCenterPage() {
  const router = useRouter();
  const patientId = decodeURIComponent(String(useParams()?.id ?? ''));
  const session = useSession('ipd');
  const { data, loading, error, reload } = useQuery(
    session && `${session.hospitalId}/${patientId}`,
    () => loadIpdChart(patientId),
    EMPTY_CHART
  );
  const { patient, vitals: vitalsList, diets: dietList, therapies: therapyList, soapNotes: soapList } = data;
  const { data: staff } = useCollection(session?.hospitalId ?? null, staffStore);

  const [activeTab, setActiveTab] = useState<'vitals' | 'diet' | 'panchakarma' | 'soap'>('vitals');
  const [actionNotice, setNotice] = useState<Notice | null>(null);
  const notice: Notice | null = actionNotice ?? (error ? { type: 'error', text: error } : null);

  // Form Inputs
  const [bp, setBp] = useState('120/80');
  const [temp, setTemp] = useState('98.6');
  const [pulse, setPulse] = useState('72');
  const [spo2, setSpo2] = useState('98');
  const [mealType, setMealType] = useState('Breakfast (Pratashahara)');
  const [dietDirectives, setDietDirectives] = useState('');
  const [procedureName, setProcedureName] = useState('Nasya — ₹700 (45 Mins)');
  const [chosenTherapist, setAssignedTherapist] = useState('');
  const [soapNote, setSoapNote] = useState('');

  const therapistOptions = listTherapists(staff);
  const assignedTherapist = therapistOptions.includes(chosenTherapist) ? chosenTherapist : therapistOptions[0];

  const canEditIpd = can(session?.user, 'ipd', 'edit', { requireGrant: true });
  const canWriteSoapNotes = isPhysicianOrAdmin(session?.user);
  const userName = displayName(session?.user ?? null, 'Staff');

  /** Runs one action on the chart, then refreshes it and reports the outcome. */
  const perform = async (allowed: boolean, denied: string, success: string, action: (patient: Patient) => Promise<unknown>) => {
    if (!patient) return false;
    if (!allowed) {
      setNotice({ type: 'error', text: denied });
      return false;
    }
    try {
      await action(patient);
      await reload();
      setNotice({ type: 'success', text: success });
      return true;
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
      return false;
    }
  };

  const NO_EDIT = 'Action Blocked: Your role does not have Edit privileges for IPD Clinical Flowsheets.';

  const handleSaveVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    await perform(canEditIpd, NO_EDIT, 'Shift vitals recorded.', (current) =>
      vitalsStore(current).create(createVitals({ bp, temp, pulse, spo2, nurse: userName }))
    );
  };

  const handleDispatchDiet = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await perform(
      canEditIpd,
      NO_EDIT,
      'Pathya Aahar meal directive dispatched to Kitchen.',
      async (current) => dietStore(current).create(createDiet(mealType, dietDirectives))
    );
    if (saved) setDietDirectives('');
  };

  const handleScheduleTherapy = async (e: React.FormEvent) => {
    e.preventDefault();
    await perform(canEditIpd, NO_EDIT, 'Panchakarma therapy scheduled and synced with Billing Desk.', (current) =>
      scheduleTherapy(current, procedureName, assignedTherapist)
    );
  };

  const handleSaveSoap = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await perform(
      canWriteSoapNotes,
      'Clinical Access Denied: Doctor SOAP Notes can only be authored by Registered Physicians.',
      'Doctor SOAP round note recorded and sealed.',
      async (current) => soapNoteStore(current).create(createSoapNote(soapNote, userName))
    );
    if (saved) setSoapNote('');
  };

  const handleDischargePatient = async () => {
    if (
      canEditIpd &&
      !confirm('Are you sure you want to process NABH discharge, free the bed, and move patient to billing?')
    ) {
      return;
    }
    const discharged = await perform(
      canEditIpd,
      'Action Blocked: Only authorized medical staff with edit privileges can process discharge.',
      'Patient discharged.',
      (current) => dischargePatient(current.id)
    );
    if (discharged) router.push('/billing');
  };

  if (!session || loading) {
    return <div className="min-h-screen bg-[#070b14] text-slate-400 p-8 text-xs">Loading IPD Command Center...</div>;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-6 md:p-8 space-y-6">
      {notice && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border ${
            notice.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
              : notice.type === 'warn'
                ? 'bg-amber-950/70 border-amber-700 text-amber-200'
                : 'bg-rose-950/80 border-rose-700 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Top Header */}
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <button
            onClick={() => router.push(`/patients/${patientId}`)}
            className="text-emerald-400 text-xs font-bold hover:underline mb-1 block uppercase tracking-wider"
          >
            &larr; Back to Patient EHR Profile
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-white capitalize">{patient?.fullName || 'Patient'}</h1>
            <span className="px-3 py-1 bg-amber-950 text-amber-300 border border-amber-800 text-xs font-bold rounded-full uppercase">
              {patient?.careStatus || 'IPD Hospitalized'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            UHID: <span className="text-emerald-400 font-bold">{patient?.uhid || patient?.id || patientId}</span> • Admission Date: {patient?.admissionDate || 'Today'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canEditIpd ? (
            <button
              onClick={handleDischargePatient}
              className="bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 font-bold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg transition-colors"
            >
              🚪 Process NABH Discharge & Free Bed
            </button>
          ) : (
            <span className="bg-slate-800 text-slate-400 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700">
              🔒 View-Only IPD Access
            </span>
          )}
        </div>
      </div>

      {/* IPD Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('vitals')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
            activeTab === 'vitals' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-[#0b1120] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          🩺 Shift Vitals ({vitalsList.length})
        </button>
        <button
          onClick={() => setActiveTab('diet')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
            activeTab === 'diet' ? 'bg-amber-600 text-white shadow-lg' : 'bg-[#0b1120] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          🍲 Kitchen Diet / Pathya Aahar ({dietList.length})
        </button>
        <button
          onClick={() => setActiveTab('panchakarma')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
            activeTab === 'panchakarma' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-[#0b1120] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          🌿 Panchakarma Schedule ({therapyList.length})
        </button>
        <button
          onClick={() => setActiveTab('soap')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
            activeTab === 'soap' ? 'bg-purple-600 text-white shadow-lg' : 'bg-[#0b1120] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          📝 Doctor SOAP Notes ({soapList.length})
        </button>
      </div>

      {/* TAB 1: SHIFT VITALS */}
      {activeTab === 'vitals' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Record Shift Vitals</h2>
            {canEditIpd ? (
              <form onSubmit={handleSaveVitals} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">BP (mmHg)</label>
                  <input type="text" value={bp} onChange={(e) => setBp(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono" />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Temperature (°F)</label>
                  <input type="text" value={temp} onChange={(e) => setTemp(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono" />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Pulse (bpm)</label>
                  <input type="text" value={pulse} onChange={(e) => setPulse(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono" />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">SpO2 (%)</label>
                  <input type="text" value={spo2} onChange={(e) => setSpo2(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono" />
                </div>
                <button type="submit" className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-white rounded-xl uppercase tracking-wider shadow">Save Vitals</button>
              </form>
            ) : (
              <p className="text-xs text-amber-400 italic bg-amber-950/40 p-3 rounded-xl border border-amber-800">
                🔒 Vitals recording is restricted. Your role has View-Only privileges for IPD.
              </p>
            )}
          </div>

          <div className="lg:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Nursing Vitals Flowsheet</h2>
            <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#1e293b] text-slate-300 font-bold">
                  <tr>
                    <th className="p-3">Time / Date</th>
                    <th className="p-3">BP</th>
                    <th className="p-3">Temp</th>
                    <th className="p-3">Pulse</th>
                    <th className="p-3">SpO2</th>
                    <th className="p-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {vitalsList.length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-center text-slate-500 italic">No vitals logged yet.</td></tr>
                  ) : (
                    vitalsList.map((v, i) => (
                      <tr key={i}>
                        <td className="p-3 font-mono text-slate-300">{v.date}</td>
                        <td className="p-3 font-mono text-emerald-400">{v.bp}</td>
                        <td className="p-3 font-mono text-slate-300">{v.temp}</td>
                        <td className="p-3 font-mono text-slate-300">{v.pulse}</td>
                        <td className="p-3 font-mono text-slate-300">{v.spo2}</td>
                        <td className="p-3 text-slate-400">{v.nurse}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KITCHEN DIET */}
      {activeTab === 'diet' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Order Pathya Aahar Meal</h2>
            {canEditIpd ? (
              <form onSubmit={handleDispatchDiet} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Meal Timing / Type</label>
                  <select value={mealType} onChange={(e) => setMealType(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white">
                    <option value="Breakfast (Pratashahara)">Breakfast (Pratashahara)</option>
                    <option value="Lunch (Madhyahna Bhojana)">Lunch (Madhyahna Bhojana)</option>
                    <option value="Evening Soup (Yusha)">Evening Soup (Yusha)</option>
                    <option value="Dinner (Ratri Bhojana)">Dinner (Ratri Bhojana)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Kitchen Directives *</label>
                  <textarea required rows={3} placeholder="e.g. Mung Yusha with Laja Manda..." value={dietDirectives} onChange={(e) => setDietDirectives(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white" />
                </div>
                <button type="submit" className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 font-bold text-white rounded-xl uppercase tracking-wider shadow">Dispatch to Kitchen</button>
              </form>
            ) : (
              <p className="text-xs text-amber-400 italic bg-amber-950/40 p-3 rounded-xl border border-amber-800">
                🔒 Kitchen diet ordering is restricted. Your role has View-Only privileges for IPD.
              </p>
            )}
          </div>

          <div className="lg:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Kitchen Feed & Orders</h2>
            <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#1e293b] text-slate-300 font-bold">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Meal</th>
                    <th className="p-3">Directives</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {dietList.length === 0 ? (
                    <tr><td colSpan={4} className="p-6 text-center text-slate-500 italic">No diet plans ordered yet.</td></tr>
                  ) : (
                    dietList.map((d, i) => (
                      <tr key={i}>
                        <td className="p-3 font-mono text-slate-300">{d.date}</td>
                        <td className="p-3 font-bold text-amber-300">{d.meal}</td>
                        <td className="p-3 text-slate-200">{d.directives}</td>
                        <td className="p-3 text-emerald-400 font-semibold">{d.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PANCHAKARMA THERAPY */}
      {activeTab === 'panchakarma' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Schedule Daily Therapy</h2>
            {canEditIpd ? (
              <form onSubmit={handleScheduleTherapy} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Procedure Name *</label>
                  <select value={procedureName} onChange={(e) => setProcedureName(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white">
                    <option value="Nasya — ₹700 (45 Mins)">Nasya — ₹700 (45 Mins)</option>
                    <option value="Abhyanga & Swedana — ₹1200 (60 Mins)">Abhyanga & Swedana — ₹1200 (60 Mins)</option>
                    <option value="Shirodhara — ₹1500 (45 Mins)">Shirodhara — ₹1500 (45 Mins)</option>
                    <option value="Basti Karma — ₹1000 (30 Mins)">Basti Karma — ₹1000 (30 Mins)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Assigned Therapist (Staff Master Sync) *</label>
                  <select
                    value={assignedTherapist}
                    onChange={(e) => setAssignedTherapist(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold"
                  >
                    {therapistOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-white rounded-xl uppercase tracking-wider shadow">Schedule Session & Bill</button>
              </form>
            ) : (
              <p className="text-xs text-amber-400 italic bg-amber-950/40 p-3 rounded-xl border border-amber-800">
                🔒 Therapy scheduling is restricted. Your role has View-Only privileges for IPD.
              </p>
            )}
          </div>

          <div className="lg:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Panchakarma Schedule & Itemized Charges</h2>
            <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#1e293b] text-slate-300 font-bold">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Procedure</th>
                    <th className="p-3">Therapist</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {therapyList.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-slate-500 italic">No therapy scheduled yet.</td></tr>
                  ) : (
                    therapyList.map((t, i) => (
                      <tr key={i}>
                        <td className="p-3 font-mono text-slate-300">{t.date}</td>
                        <td className="p-3 font-bold text-emerald-400">{t.procedure}</td>
                        <td className="p-3 text-slate-300">{t.therapist}</td>
                        <td className="p-3 font-mono text-white">₹{t.price}</td>
                        <td className="p-3 text-sky-400 font-semibold">{t.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DOCTOR SOAP NOTES */}
      {activeTab === 'soap' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-purple-400 uppercase tracking-wider">Doctor Round Note</h2>
            {canWriteSoapNotes ? (
              <form onSubmit={handleSaveSoap} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">SOAP Notes *</label>
                  <textarea required rows={4} placeholder="Record daily clinical progress..." value={soapNote} onChange={(e) => setSoapNote(e.target.value)} className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white" />
                </div>
                <button type="submit" className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 font-bold text-white rounded-xl uppercase tracking-wider shadow">Save Round Note</button>
              </form>
            ) : (
              <p className="text-xs text-rose-400 italic bg-rose-950/40 p-3 rounded-xl border border-rose-800">
                ⛔ Restricted: Doctor SOAP Notes can only be authored and signed by Registered Physicians (BAMS). Therapists do not have clinical sign-off privileges.
              </p>
            )}
          </div>

          <div className="lg:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Clinical Progress Notes</h2>
            <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#1e293b] text-slate-300 font-bold">
                  <tr>
                    <th className="p-3">Time / Date</th>
                    <th className="p-3">Clinical Progress Note</th>
                    <th className="p-3">Attending Physician</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {soapList.length === 0 ? (
                    <tr><td colSpan={3} className="p-6 text-center text-slate-500 italic">No notes recorded yet.</td></tr>
                  ) : (
                    soapList.map((s, i) => (
                      <tr key={i}>
                        <td className="p-3 font-mono text-slate-300">{s.date}</td>
                        <td className="p-3 text-white font-medium">{s.note}</td>
                        <td className="p-3 text-purple-300 font-semibold">{s.physician}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}