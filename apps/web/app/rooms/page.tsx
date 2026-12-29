'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createRoom, toggleRoomStatus } from '@/features/rooms/logic';
import { roomStore } from '@/features/rooms/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

export default function RoomsMasterPage() {
  const router = useRouter();
  const session = useSession('rooms');
  const activeHospitalId = session?.hospitalId ?? '';
  const canEditRooms = can(session?.user, 'rooms', 'edit');
  const { data: rooms, loading, error: loadError, reload } = useCollection(session?.hospitalId ?? null, roomStore);

  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');
  const [actionNotice, setStatusNotice] = useState('');
  const statusNotice = actionNotice || loadError;
  const [pendingDelete, setPendingDelete] = useState<{ id: string; roomNumber: string } | null>(null);

  // New Room Form States
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState('Private Panchakarma Suite');
  const [dailyRate, setDailyRate] = useState('2500');
  const [bedCapacity, setBedCapacity] = useState('1');

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusNotice('');
    if (!canEditRooms) {
      setError('Your role does not have edit privileges for Rooms & IPD Bed Master.');
      return;
    }
    try {
      const room = await roomStore.create((existing) =>
        createRoom({ roomNumber, roomType, dailyRate, bedCapacity }, existing)
      );
      await reload();
      setShowAddModal(false);
      setRoomNumber('');
      setDailyRate('2500');
      setBedCapacity('1');
      setStatusNotice(`Room / Bed "${room.roomNumber}" added to ${activeHospitalId}.`);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleToggleStatus = async (id: string) => {
    setStatusNotice('');
    if (!canEditRooms) {
      setStatusNotice('Room status update blocked: your role has view-only access.');
      return;
    }
    try {
      await roomStore.update(id, toggleRoomStatus);
      await reload();
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  const confirmDeleteRoom = async () => {
    if (!pendingDelete) return;
    setPendingDelete(null);
    if (!canEditRooms) {
      setStatusNotice('Room removal blocked: your role has view-only access.');
      return;
    }
    try {
      await roomStore.remove(pendingDelete.id);
      await reload();
      setStatusNotice(`Removed Room ${pendingDelete.roomNumber} from ${activeHospitalId}.`);
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mt-1">
            🛏️ Rooms & IPD Bed Master
          </h1>
          <p className="text-xs text-slate-400">
            Manage inpatient wards, private suites, and bed occupancy status for this facility.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors"
          >
            &larr; Dashboard
          </button>
          <button
            type="button"
            disabled={!canEditRooms}
            onClick={() => {
              setError('');
              setShowAddModal(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg transition-colors"
          >
            + Add Room / Bed
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
          {statusNotice}
        </div>
      )}

      {pendingDelete && (
        <div className="bg-rose-950/80 border border-rose-700 text-rose-100 p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            Delete <strong className="font-black">Room {pendingDelete.roomNumber}</strong> from{' '}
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
              onClick={confirmDeleteRoom}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      {/* Rooms Table */}
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl text-xs">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-3 flex items-center gap-2">
          <span>🏥</span> Active Ward & Suite Inventory ({rooms.length})
        </h2>

        <div className="border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[#1e293b] text-slate-300 border-b border-slate-800">
              <tr>
                <th className="p-3">Room / Bed No.</th>
                <th className="p-3">Category Type</th>
                <th className="p-3">Daily Tariff (₹)</th>
                <th className="p-3">Occupancy Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400 italic">
                    Loading rooms & beds...
                  </td>
                </tr>
              ) : rooms.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500 italic">
                    No rooms or beds configured yet for this facility. Click{' '}
                    <span className="text-emerald-400 font-bold">&quot;+ Add Room / Bed&quot;</span> to
                    begin.
                  </td>
                </tr>
              ) : (
                rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-bold text-white font-mono text-sm">
                      Room {room.roomNumber}
                      {room.patientName ? (
                        <span className="block text-[10px] font-sans text-amber-300">
                          {room.patientName} ({room.occupiedBeds || 0}/{room.bedCapacity || 1} beds)
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3 text-slate-300">{room.roomType}</td>
                    <td className="p-3 font-mono text-emerald-400">₹{room.dailyRate} / day</td>
                    <td className="p-3">
                      <span
                        className={`border text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                          room.status === 'OCCUPIED'
                            ? 'bg-amber-950 text-amber-300 border-amber-800'
                            : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {room.status}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      {canEditRooms ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(room.id)}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg font-bold transition-colors"
                          >
                            Toggle Status
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({ id: room.id, roomNumber: room.roomNumber })
                            }
                            className="bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 px-3 py-1.5 rounded-lg font-bold transition-colors"
                          >
                            Delete
                          </button>
                        </>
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

      {/* Add Room Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Add New Room / IPD Bed
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-950/80 border border-rose-700 text-rose-200 text-xs rounded-xl font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleAddRoom} className="space-y-3.5">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Room / Bed Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 104 or Bed-3"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Room Category / Type</label>
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                  >
                    <option value="Deluxe Panchakarma Suite">Deluxe Panchakarma Suite</option>
                    <option value="Private Recovery Room">Private Recovery Room</option>
                    <option value="Standard IPD Bed">Standard IPD Bed</option>
                    <option value="ICU Critical Care Bed">ICU Critical Care Bed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">Bed Capacity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bedCapacity}
                    onChange={(e) => setBedCapacity(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Daily Tariff Rate (₹) *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={dailyRate}
                  onChange={(e) => setDailyRate(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold uppercase shadow"
                >
                  Save Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}