'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/session/useSession';
import { EMPTY_SETTINGS, type HospitalSettings } from '@/features/settings/logic';
import { settingsStore } from '@/features/settings/store';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';

export default function SettingsPage() {
  const router = useRouter();
  const session = useSession();
  const activeHospitalId = session?.hospitalId ?? '';
  const { data: saved, error, loading, reload } = useQuery<HospitalSettings>(
    session && [session.hospitalId, 'settings'],
    settingsStore.get,
    EMPTY_SETTINGS
  );

  const [form, setForm] = useState(EMPTY_SETTINGS);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [formError, setErrorMsg] = useState('');
  const errorMsg = formError || error;
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => setForm(saved), [saved]);
  useEffect(() => () => clearTimeout(successTimerRef.current), []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedSuccess(false);
    try {
      await settingsStore.save(form);
      await reload();
      setSavedSuccess(true);
      clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      {/* Navigation & Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mt-1">
            ⚙️ Hospital Branding & Settings
          </h1>
          <p className="text-xs text-slate-400">
            Configure institutional identities, invoice letterheads, and clinical parameters for this outlet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push('/')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider transition-colors"
        >
          &larr; Back to Dashboard
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-950/80 border border-rose-700 text-rose-200 p-4 rounded-xl text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {savedSuccess && (
        <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 p-4 rounded-xl text-xs font-bold flex items-center gap-2">
          <span>✅</span> Hospital settings updated and isolated for Tenant: {activeHospitalId}!
        </div>
      )}

      {/* Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl max-w-4xl text-xs"
      >
        <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider border-b border-slate-800 pb-3">
          1. Legal Entity & Branding Details
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-300 font-bold mb-1">Hospital / Clinic Name *</label>
            <input
              type="text"
              required
              placeholder="Enter hospital or clinic name"
              value={form.hospitalName}
              onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1">Tagline / Subheader</label>
            <input
              type="text"
              placeholder="e.g. Multi-specialty & Ayurvedic Care"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1">Primary Senior Physician</label>
            <input
              type="text"
              placeholder="e.g. Dr. Vivek Tyagi (BAMS)"
              value={form.primaryPhysician}
              onChange={(e) => setForm({ ...form, primaryPhysician: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-emerald-300 font-bold"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1">State Reg / License No.</label>
            <input
              type="text"
              placeholder="e.g. REG-MH-2026-88"
              value={form.registrationNo}
              onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-slate-300 font-bold mb-1">GSTIN (Optional)</label>
            <input
              type="text"
              placeholder="e.g. 27AAAAA0000A1Z5"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
            />
          </div>
        </div>

        <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider border-b border-slate-800 pb-3 pt-2">
          2. Communication & Contact Information
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-300 font-bold mb-1">Contact Phone Number *</label>
            <input
              type="text"
              required
              placeholder="Enter contact number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1">Official Email Address</label>
            <input
              type="email"
              placeholder="clinic@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-slate-300 font-bold mb-1">Clinic Physical Address *</label>
            <textarea
              rows={3}
              required
              placeholder="Enter full street address, area, city, and PIN code"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-800">
          <button
            type="submit"
              disabled={loading || Boolean(error)}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg transition-colors"
          >
            Save Hospital Settings
          </button>
        </div>
      </form>
    </div>
  );
}