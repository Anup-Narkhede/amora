'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DIET_STATUSES } from '@/features/ipd/logic';
import { listMealOrders, type MealOrder } from '@/features/ipd/service';
import { dietStore } from '@/features/ipd/store';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { useFacility } from '@/features/settings/useFacility';
import { todayLocal } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';

export default function KitchenDashboardPage() {
  const router = useRouter();
  const session = useSession('kitchen');
  const activeHospitalId = session?.hospitalId ?? '';
  const canEditKitchen = can(session?.user, 'kitchen', 'edit');
  const facilitySubtitle = `${useFacility()?.hospitalName ?? ''} • Live Hospital Food Operations`;

  const [showAllDates, setShowAllDates] = useState(false);
  const [actionNotice, setStatusNotice] = useState('');
  const {
    data: activeIpdDietOrders,
    loading,
    error,
    reload,
  } = useQuery<MealOrder[]>(
    session && `${session.hospitalId}/${showAllDates ? 'all' : 'today'}`,
    () => listMealOrders(showAllDates ? null : todayLocal()),
    []
  );
  const statusNotice = actionNotice || error;

  const handleUpdateStatus = async (order: MealOrder, status: string) => {
    if (!canEditKitchen) {
      setStatusNotice('Status update blocked: your role has view-only access to Kitchen Pathya Aahar.');
      return;
    }
    setStatusNotice('');
    try {
      await dietStore({ id: order.patientId, uhid: order.patientUhid }).update(order.id, { status });
      await reload();
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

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
          }
          header,
          nav,
          button,
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header Bar */}
      <div className="no-print bg-[#0b1120] border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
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
          <div className="flex items-center gap-3">
            <span className="text-3xl">🥣</span>
            <div>
              <h1 className="text-2xl font-black text-white">Master Kitchen & Pathya Aahar Dispatcher</h1>
              <p className="text-xs text-slate-400">{facilitySubtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllDates((prev) => !prev)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider"
          >
            {showAllDates ? 'Showing All Dates' : "Showing Today's Orders"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider flex items-center gap-2"
          >
            <span>🖨️</span> Print Kitchen Dispatch Sheet
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="no-print p-3 bg-amber-950/80 border border-amber-700 text-amber-200 text-xs font-bold rounded-xl">
          {statusNotice}
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl print:border-none print:bg-white print:p-0">
        <h2 className="text-sm font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2 print:text-black">
          <span>🔥</span> Active In-Patient Pathya Meal Feed ({activeIpdDietOrders.length})
        </h2>

        {loading ? (
          <p className="text-xs text-slate-500">Loading kitchen dispatcher...</p>
        ) : activeIpdDietOrders.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs italic">
            No active IPD meal orders found for {activeHospitalId} ({showAllDates ? 'all dates' : 'today'}).
          </div>
        ) : (
          <div className="border border-slate-800 rounded-xl overflow-hidden text-xs print:border-slate-400">
            <table className="w-full text-left">
              <thead className="bg-[#1e293b] text-slate-300 print:bg-slate-100 print:text-black font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3">Bed / Room Info</th>
                  <th className="p-3">Patient Name</th>
                  <th className="p-3">Meal Timing</th>
                  <th className="p-3">Kitchen Directives (Pathya Aahar)</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 print:divide-slate-300">
                {activeIpdDietOrders.map((order) => (
                  <tr key={`${order.patientId}-${order.id}`} className="hover:bg-slate-900/50 print:hover:bg-transparent">
                    <td className="p-3 font-bold text-amber-300 print:text-black">{order.roomInfo || 'IPD Ward'}</td>
                    <td className="p-3 font-bold text-white print:text-black">
                      <button
                        type="button"
                        onClick={() => router.push(`/ipd/${order.patientId}`)}
                        className="no-print hover:underline text-emerald-400"
                      >
                        {order.patientName}
                      </button>
                      <span className="hidden print:inline">{order.patientName}</span>
                    </td>
                    <td className="p-3 font-semibold text-slate-300 print:text-black">{order.meal}</td>
                    <td className="p-3 text-white font-medium bg-[#070b14]/50 print:bg-transparent print:text-black rounded-lg">
                      {order.directives}
                    </td>
                    <td className="p-3 font-mono text-slate-400 print:text-black">{order.date || 'Today'}</td>
                    <td className="p-3">
                      <select
                        disabled={!canEditKitchen}
                        value={order.status}
                        onChange={(e) => handleUpdateStatus(order, e.target.value)}
                        className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] px-2.5 py-1 rounded-lg font-bold disabled:opacity-60 print:bg-transparent print:border-none print:text-black"
                      >
                        {DIET_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}