'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Area, Permission } from '@/features/session/types';
import { useSession } from '@/features/session/useSession';
import { DEFAULT_PERMISSIONS, isValidPinFormat, togglePermission } from '@/features/staff/logic';
import { staffStore } from '@/features/staff/store';
import type { Staff } from '@/features/staff/types';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const MODULES_LIST: { key: Area; label: string }[] = [
  { key: 'opd', label: 'OPD & Patient EHR' },
  { key: 'ipd', label: 'IPD Ward & Clinical Flowsheets' },
  { key: 'treatments', label: 'Treatment & Rate Master' },
  { key: 'rooms', label: 'Room & Bed Master' },
  { key: 'billing', label: 'Billing & Invoicing Desk' },
  { key: 'reports', label: 'Financial Audit Reports' },
  { key: 'inventory', label: 'Pharmacy Inventory' },
  { key: 'kitchen', label: 'Kitchen Pathya Aahar' },
  { key: 'staff', label: 'Staff Master & Security' },
];

type Notice = { type: 'success' | 'error' | 'warn'; text: string };

export default function StaffAccessConsolePage() {
  const router = useRouter();
  const session = useSession('staff');
  const activeHospitalId = session?.hospitalId ?? '';
  const { data: savedStaff, error, reload } = useCollection(session?.hospitalId ?? null, staffStore);

  // Unsaved permission changes, by staff ID.
  const [drafts, setDrafts] = useState<Record<string, Staff>>({});
  const [chosenStaffId, setSelectedStaffId] = useState('');
  const [newPinOrPass, setNewPinOrPass] = useState('');
  const [timedNotice, setNotice] = useState<Notice | null>(null);
  const notice: Notice | null = timedNotice ?? (error ? { type: 'error', text: error } : null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => setDrafts({}), [activeHospitalId]);
  useEffect(() => () => clearTimeout(noticeTimerRef.current), []);

  const showTimedNotice = useCallback((type: Notice['type'], text: string) => {
    setNotice({ type, text });
    clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 4000);
  }, []);

  const staffList = savedStaff.map((staff) => ({
    ...staff,
    permissions: { ...DEFAULT_PERMISSIONS, ...(drafts[staff.id] ?? staff).permissions },
  }));
  const currentStaff = staffList.find((staff) => staff.id === chosenStaffId) ?? staffList[0];
  const selectedStaffId = currentStaff?.id ?? '';

  const handlePermissionToggle = (area: Area, action: keyof Permission) => {
    if (!currentStaff) return;
    setDrafts((prev) => ({ ...prev, [currentStaff.id]: togglePermission(currentStaff, area, action) }));
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStaff) return;
    try {
      await staffStore.update(currentStaff.id, { permissions: currentStaff.permissions });
      await reload();
      setDrafts(({ [currentStaff.id]: _saved, ...rest }) => rest);
      showTimedNotice('success', `Security matrix saved for ${currentStaff.staffName} (${activeHospitalId}).`);
    } catch (err) {
      showTimedNotice('error', errorMessage(err));
    }
  };

  const handleCredentialUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStaff) return;
    if (!isValidPinFormat(newPinOrPass)) {
      showTimedNotice('error', 'Login PIN must be 4 to 6 digits to match portal authentication.');
      return;
    }
    try {
      await staffStore.update(currentStaff.id, { pin: newPinOrPass.trim() });
      await reload();
      setNewPinOrPass('');
      showTimedNotice('success', `Login PIN updated for ${currentStaff.staffName} (${activeHospitalId}).`);
    } catch (err) {
      showTimedNotice('error', errorMessage(err));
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
          <h1 className="text-3xl font-black text-white tracking-tight">Staff Access Control & Security Console</h1>
          <p className="text-xs text-slate-400 mt-1">
            NABH 2026 Compliance • Role-Based Page Permissions & Dynamic Credential Management
          </p>
        </div>
      </div>

      {/* Notification Banner */}
      {notice && (
        <div
          className={`p-4 rounded-xl text-xs font-bold border shadow-lg ${
            notice.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-300 border-emerald-800'
              : notice.type === 'warn'
                ? 'bg-amber-950/90 text-amber-200 border-amber-700'
                : 'bg-rose-950/90 text-rose-200 border-rose-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {staffList.length === 0 ? (
        <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-white">No staff members registered for {activeHospitalId}</p>
          <p className="text-xs text-slate-400">
            Add staff members in Staff Master first so permissions and login PINs can be configured.
          </p>
          <button
            type="button"
            onClick={() => router.push('/staff')}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider"
          >
            Go to Staff Master
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Staff Directory Selection */}
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider border-b border-slate-800 pb-3">
              Select Employee / Staff Member
            </h2>

            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {staffList.map((s) => {
                const isSelected = s.id === selectedStaffId;
                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      setSelectedStaffId(s.id);
                      setNewPinOrPass('');
                    }}
                    className={`p-4 rounded-xl cursor-pointer border transition-all ${
                      isSelected
                        ? 'bg-emerald-950/40 border-emerald-500 shadow-lg'
                        : 'bg-[#070b14] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-white text-sm">{s.staffName}</p>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {s.roleType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 font-mono">
                      Login PIN: <span className="text-amber-300 font-bold">{s.pin || '1234'}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Permissions & PIN Configuration Panel */}
          <div className="lg:col-span-2 space-y-6">
            {currentStaff && (
              <>
                {/* PIN Management Box */}
                <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                        Dynamic Login PIN Console — {currentStaff.staffName}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Update 4-6 digit portal login PIN for secure session authentication
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCredentialUpdate} className="flex gap-3 items-center">
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 4-6 digit PIN..."
                      value={newPinOrPass}
                      onChange={(e) => setNewPinOrPass(e.target.value)}
                      className="flex-1 p-3 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono font-bold text-sm"
                    />
                    <button
                      type="submit"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-xl text-xs uppercase tracking-wider shadow transition-colors"
                    >
                      Update PIN
                    </button>
                  </form>
                </div>

                {/* Granular Module Permissions Matrix with Save Button */}
                <form
                  onSubmit={handleSavePermissions}
                  className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4"
                >
                  <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-sky-400 uppercase tracking-wider">
                        Module Access Matrix (View & Edit Privileges)
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Tick boxes to grant or restrict access per module, then click save
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center gap-1.5"
                    >
                      <span>💾</span> Implement Changes
                    </button>
                  </div>

                  <div className="border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1e293b] text-slate-300 border-b border-slate-800">
                        <tr>
                          <th className="p-3">HMS Module</th>
                          <th className="p-3 text-center">Can View</th>
                          <th className="p-3 text-center">Can Edit / Modify</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {MODULES_LIST.map((m) => {
                          const perms = currentStaff.permissions?.[m.key] || { view: true, edit: false };
                          return (
                            <tr key={m.key} className="hover:bg-slate-800/40 transition-colors">
                              <td className="p-3 font-bold text-white">{m.label}</td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(perms.view)}
                                  onChange={() => handlePermissionToggle(m.key, 'view')}
                                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                                />
                              </td>
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(perms.edit)}
                                  onChange={() => handlePermissionToggle(m.key, 'edit')}
                                  className="w-4 h-4 accent-sky-500 cursor-pointer"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-6 py-3 rounded-xl text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center gap-2"
                    >
                      <span>💾</span> Implement Changes for {currentStaff.staffName}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}