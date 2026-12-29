'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { ScheduledTherapy } from '@/features/schedule/logic';
import { loadTherapistSchedule } from '@/features/schedule/service';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useQuery } from '@/lib/hooks';

export default function TherapistDashboardPage() {
  const router = useRouter();
  const session = useSession();
  const activeHospitalId = session?.hospitalId ?? '';
  const {
    data: therapyList,
    loading,
    error: statusNotice,
  } = useQuery<ScheduledTherapy[]>(session?.hospitalId ?? null, () => loadTherapistSchedule(todayLocal()), []);

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-6 gap-4 flex-wrap">
        <div>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="text-emerald-400 text-xs font-semibold hover:underline mb-2 block uppercase tracking-wider"
          >
            &larr; Back to Main Dashboard
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
              Tenant ID: {activeHospitalId}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🥣</span>
            <h1 className="text-3xl font-bold text-white tracking-tight">Therapist Treatment Schedule</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Live Date-wise Execution Sheet • Today is{' '}
            <strong className="text-amber-400">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </strong>
          </p>
        </div>

        {/* Quick Color Legend */}
        <div className="hidden md:flex items-center gap-4 bg-[#0b1120] border border-slate-800 px-4 py-2 rounded-xl text-xs">
          <span className="flex items-center gap-1.5 font-bold text-amber-400">
            <span className="w-3 h-3 rounded-full bg-amber-500 animate-pulse"></span> TODAY (Current Session)
          </span>
          <span className="flex items-center gap-1.5 font-bold text-sky-400">
            <span className="w-3 h-3 rounded-full bg-sky-500"></span> FUTURE (Upcoming)
          </span>
          <span className="flex items-center gap-1.5 font-bold text-slate-400">
            <span className="w-3 h-3 rounded-full bg-slate-600"></span> PAST (Completed)
          </span>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3.5 bg-amber-950/80 border border-amber-700 text-amber-200 text-xs font-bold rounded-xl">
          {statusNotice}
        </div>
      )}

      {loading ? (
        <p className="text-slate-400 text-xs">Loading therapy schedules...</p>
      ) : therapyList.length === 0 ? (
        <div className="p-8 bg-[#0b1120] border border-slate-800 rounded-2xl text-center">
          <p className="text-slate-400 text-xs">
            No active therapy schedules assigned for {activeHospitalId}.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {therapyList.map((t) => (
            <div
              key={t.uniqueKey}
              className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
            >
              {/* Patient & Therapy Banner */}
              <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800/80 pb-4 gap-3">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-xl font-bold text-white">{t.patientName}</h2>
                    <span className="bg-slate-800 text-slate-300 border border-slate-700 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase">
                      {t.patientGender || 'N/A'}
                    </span>
                    <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 px-3 py-0.5 rounded-full text-xs font-bold uppercase">
                      📍 {t.roomInfo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono">UHID: {t.uhid}</p>
                </div>

                <div className="text-right">
                  <span className="text-lg font-bold text-indigo-300 block">{t.therapyName}</span>
                  <span className="text-xs text-slate-400">
                    Total Duration: {t.dailyBreakdown.length} Days
                  </span>
                </div>
              </div>

              {/* Date-wise Interactive Timeline Grid */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Day-by-Day Treatment Progression:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {t.dailyBreakdown.map((day) => {
                    let cardStyle = 'bg-[#070b14] border-slate-800/80 text-slate-400';
                    let badgeStyle = 'bg-slate-800 text-slate-400 border-slate-700';

                    if (day.statusTag === 'TODAY') {
                      cardStyle =
                        'bg-gradient-to-br from-amber-950/80 to-[#0b1120] border-2 border-amber-500 text-white shadow-lg shadow-amber-500/10 scale-[1.03]';
                      badgeStyle = 'bg-amber-500 text-slate-950 font-black animate-pulse';
                    } else if (day.statusTag === 'FUTURE') {
                      cardStyle = 'bg-sky-950/30 border border-sky-800/60 text-sky-200';
                      badgeStyle = 'bg-sky-900/80 text-sky-300 border border-sky-700 font-semibold';
                    } else if (day.statusTag === 'PAST') {
                      cardStyle = 'bg-[#070b14]/60 border border-slate-800/50 text-slate-500 opacity-75';
                      badgeStyle = 'bg-slate-900 text-slate-500 border border-slate-800';
                    }

                    return (
                      <div
                        key={`${t.uniqueKey}-${day.dayNum}`}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between space-y-2 transition-all ${cardStyle}`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold font-mono uppercase tracking-wider">
                            Day {day.dayNum}
                          </span>
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wide ${badgeStyle}`}
                          >
                            {day.statusTag}
                          </span>
                        </div>

                        <div>
                          <p className="text-xs font-bold mt-1">{day.dateFormatted}</p>
                          <p className="text-[11px] font-medium mt-1 text-slate-300">{t.therapyName}</p>
                        </div>

                        {day.statusTag === 'TODAY' && (
                          <div className="pt-2 border-t border-amber-500/30 text-[10px] text-amber-300 font-bold uppercase tracking-wider flex items-center justify-between">
                            <span>⚡ Session Due</span>
                            <span className="text-xs">➔</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Instructions Footer */}
              {t.notes && (
                <div className="p-3 bg-[#070b14] border border-slate-800 rounded-xl text-xs text-slate-300 flex items-start gap-2">
                  <span className="text-amber-400 text-sm">ℹ</span>
                  <p>
                    <strong>Doctor&apos;s Notes for Therapist:</strong> {t.notes}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}