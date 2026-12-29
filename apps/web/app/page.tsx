'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import TenantSwitcher from '@/components/TenantSwitcher';
import { createPatient, isHospitalized, searchPatients } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { countOccupiedBeds } from '@/features/rooms/logic';
import { roomStore } from '@/features/rooms/store';
import { can, formatSessionLabel } from '@/features/session/logic';
import { sessionStore } from '@/features/session/store';
import { useSession } from '@/features/session/useSession';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const BLANK_FORM = { fullName: '', phone: '', gender: 'MALE', email: '' };

export default function DashboardPage() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const router = useRouter();
  const search = useSearchParams().get('search') ?? '';
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const { data: patients, loading, error, reload } = useCollection(hospitalId, patientStore);
  const { data: rooms } = useCollection(hospitalId, roomStore);

  const [actionError, setActionError] = useState('');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);

  if (!session) {
    return (
      <div className="min-h-screen bg-[#070b14] text-slate-400 flex items-center justify-center p-8 text-xs">
        Verifying facility session...
      </div>
    );
  }

  const currentUser = session.user;
  const storageNotice = actionError || error;
  const visiblePatients = searchPatients(patients, search);
  const patientIpdCount = patients.filter((patient) => isHospitalized(patient.careStatus)).length;
  const occupiedIpdCount = countOccupiedBeds(rooms);

  const canViewRooms = can(currentUser, 'rooms', 'view');
  const canViewStaff = can(currentUser, 'staff', 'view');
  const canViewBilling = can(currentUser, 'billing', 'view');
  const canViewSecurityConsole = can(currentUser, 'staff', 'edit', { requireGrant: true });

  const handleLogout = async () => {
    await sessionStore.signOut();
    router.replace('/login');
  };

  const openRegisterModal = () => {
    setActionError('');
    setShowRegisterModal(true);
  };

  const closeRegisterModal = () => {
    setShowRegisterModal(false);
    setForm(BLANK_FORM);
  };

  const handleRegisterPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    try {
      await patientStore.create((existing) => createPatient(form, existing));
      await reload();
      closeRegisterModal();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      <TenantSwitcher />

      {storageNotice && (
        <div className="bg-amber-950/70 border border-amber-700 text-amber-200 p-3 rounded-xl text-xs font-semibold">
          {storageNotice}
        </div>
      )}

      <div className="border-b border-slate-800 pb-5 space-y-4">
        {/* Row 1: Title + Session Pill */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="text-2xl shrink-0">🌿</span>
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight truncate">
                Clinical Operations Command Center
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Live multi-tenant practice management &amp; electronic health records
            </p>
          </div>

          <div className="bg-[#0b1120] border border-emerald-800/80 px-4 py-2 rounded-xl flex items-center gap-3 self-start lg:self-auto shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div className="text-xs">
              <span className="text-[10px] text-slate-400 block font-bold uppercase">
                Authenticated Session:
              </span>
              <span className="text-emerald-300 font-black">
                {currentUser?.name || currentUser?.staffName || 'User'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-2 bg-rose-950 text-rose-300 border border-rose-800 px-3 py-1 rounded-lg text-[10px] font-bold hover:bg-rose-900 transition-colors uppercase"
            >
              🔒 Lock / Switch
            </button>
          </div>
        </div>

        {/* Row 2: Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push('/settings')}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider transition-colors"
          >
            ⚙️ Hospital Settings
          </button>

          {canViewRooms && (
            <button
              type="button"
              onClick={() => router.push('/rooms')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider transition-colors"
            >
              🛏️ Rooms Master
            </button>
          )}

          {canViewStaff && (
            <button
              type="button"
              onClick={() => router.push('/staff')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider transition-colors"
            >
              👨‍⚕️ Staff Master
            </button>
          )}

          {canViewSecurityConsole && (
            <button
              type="button"
              onClick={() => router.push('/staff-access')}
              className="bg-purple-800 hover:bg-purple-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg transition-colors"
            >
              🔐 Staff Access &amp; Security
            </button>
          )}

          {canViewBilling && (
            <button
              type="button"
              onClick={() => router.push('/billing')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider transition-colors"
            >
              💳 Billing
            </button>
          )}

          <button
            type="button"
            onClick={openRegisterModal}
            className="ml-auto bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl text-xs uppercase tracking-wider shadow-lg flex items-center gap-2 transition-colors"
          >
            <span>👤</span> + Register Patient
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Total Patients</p>
          <p className="text-3xl font-black text-white">{patients.length}</p>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">IPD Bed Occupancy</p>
          <p className="text-3xl font-black text-sky-400">
            {occupiedIpdCount}{' '}
            <span className="text-xs font-normal text-slate-400">Occupied</span>
          </p>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Active Protocols</p>
          <p className="text-3xl font-black text-emerald-400">{patientIpdCount}</p>
        </div>
        <div className="bg-[#0b1120] border border-slate-800 p-5 rounded-2xl space-y-1">
          <p className="text-slate-400 font-bold uppercase text-[10px]">Logged In Session</p>
          <p className="text-xs font-bold text-emerald-400 mt-2">
            {formatSessionLabel(currentUser)}
          </p>
        </div>
      </div>

      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <span>👥</span> Registered Patient Directory ({visiblePatients.length})
          </h2>
          {search && (
            <button
              type="button"
              onClick={() => router.push('/')}
              className="mr-auto ml-4 text-xs text-slate-300 bg-slate-800 border border-slate-700 px-3 py-1 rounded-lg hover:bg-slate-700"
            >
              Search: &quot;{search}&quot; ✕
            </button>
          )}
          <button
            type="button"
            onClick={openRegisterModal}
            className="text-xs text-emerald-400 font-bold hover:underline"
          >
            + Register New Patient
          </button>
        </div>

        <div className="border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#1e293b] text-slate-300 border-b border-slate-800">
              <tr>
                <th className="p-3">Patient Name</th>
                <th className="p-3">UHID</th>
                <th className="p-3">Gender</th>
                <th className="p-3">Contact Phone</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400 italic">
                    Loading patient directory...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                    No patients registered yet for this facility. Click{' '}
                    <span className="text-emerald-400 font-bold">&quot;+ Register Patient&quot;</span>{' '}
                    to begin.
                  </td>
                </tr>
              ) : visiblePatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                    No patients match &quot;{search}&quot;.
                  </td>
                </tr>
              ) : (
                visiblePatients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-bold text-white capitalize">{p.fullName}</td>
                    <td className="p-3 font-mono text-emerald-400">{p.uhid || p.id}</td>
                    <td className="p-3 text-slate-300">{p.gender}</td>
                    <td className="p-3 font-mono text-slate-300">{p.phone}</td>
                    <td className="p-3">
                      <span
                        className={`border text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                          p.careStatus?.includes('IPD')
                            ? 'bg-amber-950 text-amber-300 border-amber-800'
                            : p.careStatus?.includes('Settled')
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {p.careStatus || 'OPD Outpatient'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/patients/${p.id}`)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1 rounded-lg text-xs transition-colors"
                      >
                        Open EHR Chart &rarr;
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showRegisterModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Register New OPD / IPD Patient
              </h2>
              <button
                type="button"
                onClick={closeRegisterModal}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterPatient} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patil"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Gender *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="10-digit mobile"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Email Address</label>
                <input
                  type="email"
                  placeholder="e.g. ramesh@gmail.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={closeRegisterModal}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg"
                >
                  Save &amp; Register Patient Directory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}