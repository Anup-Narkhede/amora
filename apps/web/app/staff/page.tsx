'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/session/useSession';
import { createStaff } from '@/features/staff/logic';
import { staffStore } from '@/features/staff/store';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

type Notice = { type: 'success' | 'error' | 'warn'; text: string };

export default function StaffMasterPage() {
  const router = useRouter();
  const session = useSession('staff');
  const activeHospitalId = session?.hospitalId ?? '';
  const { data: staffList, error, reload } = useCollection(session?.hospitalId ?? null, staffStore);

  const [actionNotice, setNotice] = useState<Notice | null>(null);
  const notice: Notice | null = actionNotice ?? (error ? { type: 'error', text: error } : null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  // Form States
  const [staffName, setStaffName] = useState('');
  const [roleType, setRoleType] = useState('Doctor / Physician');
  const [credentials, setCredentials] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const staff = await staffStore.create(
        createStaff({ staffName, roleType, credentials, department, phone })
      );
      await reload();
      setStaffName('');
      setCredentials('');
      setDepartment('');
      setPhone('');
      setNotice({ type: 'success', text: `${staff.staffName} added to the staff roster.` });
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
    }
  };

  const confirmDeleteStaff = async () => {
    if (!pendingDelete) return;
    try {
      await staffStore.remove(pendingDelete.id);
      await reload();
      setNotice({ type: 'success', text: `${pendingDelete.name} removed from the staff roster.` });
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
    }
    setPendingDelete(null);
  };

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      {/* Top Header */}
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="text-emerald-400 text-xs font-bold hover:underline mb-1 block uppercase tracking-wider"
          >
            &larr; Back to Main Dashboard
          </button>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-2xl font-black text-white uppercase tracking-wider mt-1">Staff & Doctor Master Roster</h1>
          <p className="text-xs text-slate-400">NABH Compliant Credential Guard for Physicians, Therapists & Nursing Staff</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-3 py-1 bg-emerald-950 text-emerald-300 border border-emerald-800 text-xs font-bold rounded-xl">
            Total Staff Active: {staffList.length}
          </span>
        </div>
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
            Remove <strong className="font-black">{pendingDelete.name}</strong> from the staff roster for <strong>{activeHospitalId}</strong>?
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
              onClick={confirmDeleteStaff}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold"
            >
              Confirm Remove
            </button>
          </div>
        </div>
      )}

      {/* Staff Addition Form & Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Add Staff Member / Doctor</h2>
          <form onSubmit={handleAddStaff} className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="Enter full name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Role Classification *</label>
              <select
                value={roleType}
                onChange={(e) => setRoleType(e.target.value)}
                className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
              >
                <option value="Doctor / Physician">Doctor / Physician</option>
                <option value="Therapist">Therapist</option>
                <option value="Nursing Staff">Nursing Staff</option>
                <option value="Pharmacy Staff">Pharmacy Staff</option>
                <option value="Administration">Administration</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Credentials / Registration No. *</label>
              <input
                type="text"
                required
                placeholder="e.g. BAMS, Reg No: MAH-AYUSH-101"
                value={credentials}
                onChange={(e) => setCredentials(e.target.value)}
                className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Department / Unit</label>
              <input
                type="text"
                placeholder="e.g. Therapy Unit / IPD Ward"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">Contact Phone</label>
              <input
                type="text"
                placeholder="Enter 10-digit mobile or +91 number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-white rounded-xl uppercase tracking-wider shadow-lg transition-colors"
            >
              + Register Staff Member
            </button>
          </form>
        </div>

        {/* Staff Directory Table */}
        <div className="md:col-span-2 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Hospital Staff & Doctor Directory</h2>

          <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-[#1e293b] text-slate-300 font-bold">
                <tr>
                  <th className="p-3">Name & Credentials</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {staffList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500 italic">
                      No staff registered yet for this facility. Add a staff member using the form.
                    </td>
                  </tr>
                ) : (
                  staffList.map((staff) => (
                    <tr key={staff.id}>
                      <td className="p-3">
                        <p className="font-bold text-white text-sm">{staff.staffName}</p>
                        <p className="text-[10px] text-emerald-400 font-mono">{staff.credentials}</p>
                      </td>
                      <td className="p-3 font-semibold text-sky-300">{staff.roleType}</td>
                      <td className="p-3 text-slate-300">{staff.department}</td>
                      <td className="p-3 font-mono text-slate-400">{staff.phone || '—'}</td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ id: staff.id, name: staff.staffName })}
                          className="bg-rose-950 text-rose-300 border border-rose-800 font-bold px-2.5 py-1 rounded-lg hover:bg-rose-900 transition-colors"
                        >
                          Remove
                        </button>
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