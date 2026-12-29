'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { can, displayName } from '@/features/session/logic';
import { sessionStore } from '@/features/session/store';
import { useSession } from '@/features/session/useSession';
import type { Area } from '@/features/session/types';
import { useFacility } from '@/features/settings/useFacility';

interface NavItem {
  label: string;
  href: string;
  icon: string;
  area?: Area;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: '📊' },
  { label: 'Patient Directory (EHR)', href: '/patients', icon: '👤', area: 'opd' },
  { label: 'Appointments', href: '/appointments', icon: '📅' },
  { label: 'Panchakarma Sessions', href: '/panchakarma', icon: '🌿' },
  { label: 'Staff & Therapists', href: '/staff', icon: '👨‍⚕️', area: 'staff' },
  { label: 'Prescriptions', href: '/prescriptions', icon: '📝' },
  { label: 'Pharmacy & Inventory', href: '/inventory', icon: '💊', area: 'inventory' },
  { label: 'Billing & Invoices', href: '/billing', icon: '💳', area: 'billing' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const facilityTitle = useFacility()?.hospitalName ?? '';
  const activeHospitalId = session?.hospitalId ?? '';
  const user = session?.user ?? null;
  const userName = displayName(user, '');
  const userRole = user?.role || user?.roleType || 'Staff';
  const visibleNavItems = navItems.filter((item) => !item.area || can(user, item.area, 'view'));

  const handleLogout = async () => {
    await sessionStore.signOut();
    router.push('/login');
  };

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between min-h-screen text-slate-100 p-4 shrink-0">
      <div>
        {/* Clinic Header */}
        <div className="flex items-center space-x-3 px-2 py-4 border-b border-slate-800 mb-6">
          <span className="text-2xl">🌿</span>
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-emerald-400 truncate">{facilityTitle}</h2>
            <p className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
              Tenant: {activeHospitalId || 'default'}
            </p>
          </div>
        </div>

        {/* Active Role Indicator Card */}
        <div className="mx-2 mb-6 p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-200 truncate">{userName}</p>
            <span className="inline-block mt-0.5 px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 truncate max-w-full">
              {userRole}
            </span>
          </div>
        </div>

        {/* Dynamic Navigation Menu */}
        <nav className="space-y-1">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <span className="text-sm">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Logout Footer Button */}
      <div className="pt-4 border-t border-slate-800">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-slate-950 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-800/50 rounded-lg text-xs font-medium transition-colors"
        >
          <span>🚪</span>
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}