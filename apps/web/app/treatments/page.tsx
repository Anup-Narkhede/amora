'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { createTreatment } from '@/features/treatments/logic';
import { treatmentStore } from '@/features/treatments/store';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

type Notice = { type: 'success' | 'error' | 'warn'; text: string };
const NO_EDIT: Notice = {
  type: 'error',
  text: 'Your role does not have edit privileges for Treatment Master.',
};

export default function TreatmentMasterPage() {
  const router = useRouter();
  const session = useSession('treatments');
  const activeHospitalId = session?.hospitalId ?? '';
  const canEditTreatments = can(session?.user, 'treatments', 'edit');
  const { data: treatments, loading, error, reload } = useCollection(session?.hospitalId ?? null, treatmentStore);

  const [actionNotice, setNotice] = useState<Notice | null>(null);
  const notice: Notice | null = actionNotice ?? (error ? { type: 'error', text: error } : null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  // Form States
  const [treatmentName, setTreatmentName] = useState('');
  const [category, setCategory] = useState('Panchakarma');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('45 Mins');
  const [description, setDescription] = useState('');

  const handleAddTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditTreatments) {
      setNotice(NO_EDIT);
      return;
    }
    try {
      const treatment = await treatmentStore.create(
        createTreatment({ treatmentName, category, price, duration, description })
      );
      await reload();
      setTreatmentName('');
      setPrice('');
      setDescription('');
      setNotice({
        type: 'success',
        text: `Treatment "${treatment.treatmentName}" added to ${activeHospitalId} rate master.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
    }
  };

  const confirmDeleteTreatment = async () => {
    if (!pendingDelete) return;
    setPendingDelete(null);
    if (!canEditTreatments) {
      setNotice(NO_EDIT);
      return;
    }
    try {
      await treatmentStore.remove(pendingDelete.id);
      await reload();
      setNotice({ type: 'success', text: `Treatment "${pendingDelete.name}" removed from rate master.` });
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
    }
  };

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
        <div>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="text-emerald-400 text-xs font-bold hover:underline mb-2 block uppercase tracking-wider"
          >
            &larr; Back to Main Dashboard
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Treatment & Rate Master</h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure clinic services, procedures, clinical protocols, and standardized pricing for billing.
          </p>
        </div>
        {!canEditTreatments && (
          <span className="px-4 py-2 bg-slate-800 text-slate-400 border border-slate-700 rounded-xl text-xs font-bold">
            🔒 View-Only Rate Card Access
          </span>
        )}
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl text-xs font-bold border ${
            notice.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
              : notice.type === 'warn'
                ? 'bg-amber-950/80 border-amber-700 text-amber-200'
                : 'bg-rose-950/80 border-rose-700 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {pendingDelete && (
        <div className="bg-rose-950/80 border border-rose-700 text-rose-100 p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            Remove <strong className="font-black">{pendingDelete.name}</strong> from the rate master for{' '}
            <strong>{activeHospitalId}</strong>?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteTreatment}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Add Treatment Form */}
        <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider border-b border-slate-800 pb-3">
            + Add New Treatment / Service
          </h2>

          <form onSubmit={handleAddTreatment} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">Treatment / Service Name *</label>
              <input
                type="text"
                required
                disabled={!canEditTreatments}
                placeholder="e.g. Nasya Karma or Consultation"
                value={treatmentName}
                onChange={(e) => setTreatmentName(e.target.value)}
                className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Category *</label>
              <select
                disabled={!canEditTreatments}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold disabled:opacity-50"
              >
                <option value="Panchakarma">Panchakarma Pradhan/Paschat Karma</option>
                <option value="Consultation">Consultation & Diagnostics</option>
                <option value="Pharmacy">Pharmacy Formulation</option>
                <option value="Therapy">General Therapeutic Bodywork</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Standard Price (₹) *</label>
                <input
                  type="number"
                  min="0"
                  required
                  disabled={!canEditTreatments}
                  placeholder="e.g. 500"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono font-bold text-emerald-400 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">Duration / Unit</label>
                <input
                  type="text"
                  disabled={!canEditTreatments}
                  placeholder="e.g. 45 Mins"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Description / Notes</label>
              <textarea
                rows={3}
                disabled={!canEditTreatments}
                placeholder="Brief procedure summary..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white disabled:opacity-50"
              />
            </div>

            <button
              type="submit"
              disabled={!canEditTreatments}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black rounded-xl uppercase tracking-wider shadow-lg transition-colors"
            >
              Save to Rate Master
            </button>
          </form>
        </div>

        {/* Treatment Directory Table */}
        <div className="lg:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex justify-between items-center border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>📋</span> Available Treatments & Rate Card ({treatments.length})
            </h2>
            <span className="text-xs text-slate-400 font-mono">Isolated per Facility</span>
          </div>

          <div className="border border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1e293b] text-slate-300 border-b border-slate-800">
                <tr>
                  <th className="p-3">Treatment Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Price</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400 italic">
                      Loading treatments...
                    </td>
                  </tr>
                ) : treatments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500 italic">
                      No treatments registered yet for this facility. Use the form to add one.
                    </td>
                  </tr>
                ) : (
                  treatments.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-3">
                        <p className="font-bold text-white">{t.treatmentName}</p>
                        {t.description && (
                          <p className="text-[10px] text-slate-400 mt-0.5">{t.description}</p>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full text-[10px] font-bold border border-slate-700">
                          {t.category}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-slate-300">{t.duration}</td>
                      <td className="p-3 font-mono font-bold text-emerald-400 text-sm">₹{t.price}</td>
                      <td className="p-3 text-right">
                        {canEditTreatments ? (
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ id: t.id, name: t.treatmentName })}
                            className="bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 font-bold px-3 py-1 rounded-lg text-xs transition-colors"
                          >
                            Delete
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic">View Only</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}