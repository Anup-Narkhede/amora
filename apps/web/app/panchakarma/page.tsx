'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PanchakarmaSession } from '@/features/panchakarma/logic';
import { panchakarmaStore } from '@/features/panchakarma/store';
import { patientStore } from '@/features/patients/store';
import { useSession } from '@/features/session/useSession';
import { useFacility } from '@/features/settings/useFacility';
import { todayLocal } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

export default function PanchakarmaPage() {
  const router = useRouter();
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const activeHospitalId = hospitalId ?? '';
  const facilitySubtitle = `${useFacility()?.hospitalName ?? ''} • Active Therapy & Session Progress`;
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { data: sessions, loading, error: loadError, reload } = useCollection(hospitalId, panchakarmaStore);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [actionNotice, setStatusNotice] = useState('');
  const statusNotice = actionNotice || loadError;

  // Form state
  const [chosenPatientId, setPatientId] = useState('');
  const selectedPatient = patients.find((patient) => patient.id === chosenPatientId) ?? patients[0];
  const patientId = selectedPatient?.id ?? '';
  const [therapyName, setTherapyName] = useState('Abhyanga & Swedana');
  const [stage, setStage] = useState('Purvakarma (Preparatory)');
  const [therapistName, setTherapistName] = useState('');
  const [startDate, setStartDate] = useState(() => todayLocal());
  const [totalDays, setTotalDays] = useState('7');
  const [notes, setNotes] = useState('');

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setStatusNotice('');
    try {
      const protocol = await panchakarmaStore.create({
        patientId,
        therapyName,
        stage,
        therapistName,
        startDate,
        totalDays,
        notes,
      });
      await reload();
      setShowModal(false);
      setNotes('');
      setTherapistName('');
      setTotalDays('7');
      setStatusNotice(`Assigned ${protocol.therapyName} (${protocol.totalDays} days) to ${protocol.patientName}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleIncrementDay = async (protocol: PanchakarmaSession) => {
    setStatusNotice('');
    try {
      await panchakarmaStore.update(protocol.id, { dayCompleted: true });
      await reload();
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="bg-slate-950 min-h-screen" />;
  }

  return (
    <div className="p-8 space-y-8 bg-slate-950 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="text-emerald-400 text-xs font-semibold hover:underline mb-2 block uppercase tracking-wider"
          >
            &larr; Back to Main Dashboard
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            🌿 Panchakarma Protocol Tracker
          </h1>
          <p className="text-xs text-slate-400 mt-1">{facilitySubtitle}</p>
        </div>
        <button
          type="button"
          disabled={patientsLoading}
          onClick={() => {
            setError('');
            setShowModal(true);
          }}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors shadow-lg shadow-emerald-900/20"
        >
          + Assign New Therapy Protocol
        </button>
      </div>

      {statusNotice && (
        <div className="p-3.5 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
          {statusNotice}
        </div>
      )}

      {/* Therapy Sessions Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 font-semibold text-xs uppercase tracking-wider text-slate-400">
          Active Panchakarma Protocols ({sessions.length})
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading therapy records...</div>
        ) : sessions.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No active Panchakarma therapies assigned for {activeHospitalId}. Click &quot;Assign New Therapy Protocol&quot; to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="p-4">Patient</th>
                  <th className="p-4">Therapy & Stage</th>
                  <th className="p-4">Therapist</th>
                  <th className="p-4">Cycle Progress</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sessions.map((s) => {
                  const safeTotal = Math.max(1, Number(s.totalDays) || 1);
                  const safeCompleted = Math.min(Math.max(0, Number(s.completedDays) || 0), safeTotal);
                  const progressPct = Math.round((safeCompleted / safeTotal) * 100);

                  return (
                    <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 font-semibold text-slate-200">
                        {s.patientName}
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-emerald-400">{s.therapyName}</div>
                        <div className="text-[10px] text-slate-400">{s.stage}</div>
                      </td>
                      <td className="p-4 text-slate-300">{s.therapistName || 'Unassigned'}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-24 bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                            <div
                              className="bg-emerald-500 h-full transition-all duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-300">
                            Day {safeCompleted}/{safeTotal}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            s.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : s.status === 'IN_PROGRESS'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {safeCompleted < safeTotal && (
                          <button
                            type="button"
                            onClick={() => handleIncrementDay(s)}
                            className="px-3 py-1 bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-300 rounded text-[11px] font-medium transition-colors"
                          >
                            + Log Day Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Protocol Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Assign Panchakarma Protocol
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Select Patient *</label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {patients.length === 0 ? (
                    <option value="">No patients found. Register patient first.</option>
                  ) : (
                    patients.map((p) => {
                      const label = p.fullName || 'Patient';
                      return (
                        <option key={p.id} value={p.id}>
                          {label} {p.uhid ? `(${p.uhid})` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Therapy Name *</label>
                  <select
                    value={therapyName}
                    onChange={(e) => setTherapyName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Abhyanga & Swedana">Abhyanga & Swedana</option>
                    <option value="Shirodhara">Shirodhara</option>
                    <option value="Vamana Karma">Vamana Karma</option>
                    <option value="Virechana Karma">Virechana Karma</option>
                    <option value="Basti Therapy (Matra/Niruha)">Basti Therapy (Matra/Niruha)</option>
                    <option value="Nasya Karma">Nasya Karma</option>
                    <option value="Raktamokshana">Raktamokshana</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Therapy Stage *</label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Purvakarma (Preparatory)">Purvakarma (Preparatory)</option>
                    <option value="Pradhanakarma (Main Procedure)">Pradhanakarma (Main Procedure)</option>
                    <option value="Paschatkarma (Post-Care / Samsarjana)">Paschatkarma (Post-Care)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Therapist *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh / Sunita"
                    value={therapistName}
                    onChange={(e) => setTherapistName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Total Days *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={totalDays}
                    onChange={(e) => setTotalDays(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Specific Instructions / Taila Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Use Mahanarayana Taila, maintain lukewarm temperature, 45 mins per session..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || patients.length === 0}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-lg text-xs font-medium transition-colors shadow-lg shadow-emerald-900/20"
                >
                  {submitting ? 'Saving Protocol...' : 'Assign Therapy Protocol'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}