'use client';

import { useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { hospitalStore, lastHospital } from '@/features/hospitals/store';
import { sessionStore } from '@/features/session/store';
import { isValidPinFormat } from '@/features/staff/logic';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';

export default function LoginPage() {
  const router = useRouter();
  const client = useQueryClient();
  const [chosenHospitalId, setChosenHospitalId] = useState<string | null>(null);
  const { data: hospitals, error: hospitalsError } = useQuery(['hospitals'], hospitalStore.list, []);
  const activeHospital = hospitals.find((hospital) => hospital.id === chosenHospitalId) ?? hospitals[0];
  const hospitalId = activeHospital?.id ?? '';
  const { data: staffList, error: staffError } = useQuery(
    hospitalId ? [hospitalId, 'logins'] : null,
    () => hospitalStore.listLogins(hospitalId),
    []
  );

  const [chosenStaffId, setSelectedStaffId] = useState('');
  const [pin, setPin] = useState('');
  const [formError, setError] = useState('');
  const error = formError || hospitalsError || staffError;

  const selectedStaff = staffList.find((staff) => staff.id === chosenStaffId) ?? staffList[0];
  const selectedStaffId = selectedStaff?.id ?? '';
  const isUsingBootstrapAdmin = staffList.length === 1 && staffList[0].isSetupAdmin;

  useEffect(() => setChosenHospitalId(lastHospital.get()), []);

  const chooseHospital = (id: string) => {
    setChosenHospitalId(id);
    lastHospital.set(id);
    setError('');
    setPin('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidPinFormat(pin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    try {
      await sessionStore.signIn({ hospitalId, staffId: selectedStaffId, pin });
      lastHospital.set(hospitalId);
      client.clear();
      router.push('/');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center p-6">
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-8 w-full max-w-md shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <span className="text-3xl">🌿</span>
          <h1 className="text-xl font-black text-white uppercase tracking-wider">Hospital Portal Login</h1>
          <p className="text-xs text-slate-400">Select Hospital Facility & Authenticate Doctor / Staff</p>
        </div>

        {error && (
          <div className="bg-rose-950/80 border border-rose-600 text-rose-200 p-3 rounded-xl text-xs font-bold text-center">
            {error}
          </div>
        )}

        {isUsingBootstrapAdmin && (
          <div className="bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 p-3 rounded-xl text-[11px] leading-relaxed">
            No staff registered yet for this facility. Sign in with <span className="font-bold">Hospital Facility Admin</span> (setup PIN: <span className="font-mono font-bold">1234</span>) to add doctors and staff in Staff Master.
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-bold mb-1.5">1. Hospital / Clinic Portal *</label>
            <select
              value={hospitalId}
              onChange={(e) => chooseHospital(e.target.value)}
              className="w-full p-3 bg-[#070b14] border border-emerald-800/70 rounded-xl text-emerald-300 font-bold"
            >
              {hospitals.length === 0 ? (
                <option value={hospitalId}>{hospitalId}</option>
              ) : (
                hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.city}) [{h.id}]
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1.5">2. Select Doctor / Staff Profile *</label>
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              disabled={staffList.length === 0}
              className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold disabled:opacity-50"
            >
              {staffList.length === 0 ? (
                <option value="">No staff available</option>
              ) : (
                staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1.5">3. Security PIN *</label>
            <input
              type="password"
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter 4-6 digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono tracking-widest text-center text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={staffList.length === 0}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 font-black text-white rounded-xl uppercase tracking-wider shadow-lg transition-colors"
          >
            Authenticate & Open Portal &rarr;
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800 text-center text-[11px] text-slate-500">
          {activeHospital ? `${activeHospital.name} • ${activeHospital.city}` : `Portal ID: ${hospitalId}`}
        </div>
      </div>
    </div>
  );
}