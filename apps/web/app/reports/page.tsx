'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { totalRevenue as sumRevenue } from '@/features/billing/logic';
import { invoiceStore } from '@/features/billing/store';
import { useSession } from '@/features/session/useSession';
import { useFacility } from '@/features/settings/useFacility';
import { useCollection } from '@/lib/hooks';

export default function FinancialReportsPage() {
  const router = useRouter();
  const session = useSession('reports');
  const activeHospitalId = session?.hospitalId ?? '';
  const facilitySubtitle = `${useFacility()?.hospitalName ?? ''} • NABH & Statutory Audit Financial Reconciliation Ledger`;
  const { data: invoices, error } = useCollection(session?.hospitalId ?? null, invoiceStore);
  const totalRevenue = sumRevenue(invoices);

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-8">
      <div className="flex justify-between items-center border-b border-slate-800 pb-6">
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
          <h1 className="text-3xl font-black text-white tracking-tight">Daily Financial & Sales Summary</h1>
          <p className="text-xs text-slate-400 mt-1">{facilitySubtitle}</p>
        </div>
      </div>

      <div className="bg-[#0b1120] border border-slate-800 p-6 rounded-2xl space-y-4">
        <h2 className="text-sm font-bold text-emerald-400 uppercase">
          Total Gross Billed Revenue: ₹{totalRevenue.toLocaleString('en-IN')}
        </h2>
        {error && <p className="text-xs text-rose-300">{error}</p>}
        <p className="text-xs text-slate-400">
          Showing {invoices.length} recorded invoices in audit ledger for {activeHospitalId}.
        </p>
      </div>
    </div>
  );
}