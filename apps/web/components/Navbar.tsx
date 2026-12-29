'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFacility } from '@/features/settings/useFacility';

export default function Navbar() {
  const router = useRouter();
  const facility = useFacility();
  const [searchQuery, setSearchQuery] = useState('');

  const brandTitle = facility?.hospitalName ?? 'Hospital Management System';
  const brandSubtitle = facility?.city ? `${facility.city} • HMS Portal` : 'HMS Portal';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <nav className="bg-[#0b1120] border-b border-slate-800 px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-50 shadow-md">
      {/* Brand Logo */}
      <button
        type="button"
        onClick={() => router.push('/')}
        className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity text-left"
      >
        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0">
          🌿
        </div>
        <div>
          <h1 className="text-sm font-black text-white tracking-wider uppercase">{brandTitle}</h1>
          <p className="text-[10px] text-slate-400 font-medium">{brandSubtitle}</p>
        </div>
      </button>

      {/* Global Patient Search Bar */}
      <form onSubmit={handleSearch} className="flex-1 max-w-md">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 text-xs">
            🔍
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Quick Search by Patient Name, UHID, or Phone..."
            className="w-full bg-[#070b14] border border-slate-800 rounded-xl pl-8 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>
      </form>

      {/* Navigation Module Shortcuts */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => router.push('/inventory')}
          className="bg-[#070b14] hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors"
        >
          <span>📦</span> Inventory
        </button>

        <button
          type="button"
          onClick={() => router.push('/kitchen')}
          className="bg-[#070b14] hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors"
        >
          <span>🍲</span> Kitchen
        </button>

        <button
          type="button"
          onClick={() => router.push('/reports')}
          className="bg-[#070b14] hover:bg-slate-800 border border-slate-800 text-amber-400 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors"
        >
          <span>📊</span> Reports
        </button>

        <button
          type="button"
          onClick={() => router.push('/billing')}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-md"
        >
          <span>💳</span> Billing
        </button>
      </div>
    </nav>
  );
}