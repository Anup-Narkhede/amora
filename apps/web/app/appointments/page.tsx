'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { createAppointment, type Appointment } from '@/features/appointments/logic';
import { appointmentStore } from '@/features/appointments/store';
import { patientStore } from '@/features/patients/store';
import { displayName } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const DEFAULT_SLOT = '10:00 AM - 10:30 AM';

export default function AppointmentsPage() {
  const router = useRouter();
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const activeHospitalId = hospitalId ?? '';
  const { data: patients } = useCollection(hospitalId, patientStore);
  const { data: appointments, loading, error, reload } = useCollection(hospitalId, appointmentStore);

  const [showModal, setShowModal] = useState(false);
  const [actionNotice, setStatusNotice] = useState('');
  const statusNotice = actionNotice || error;
  const [filterDate, setFilterDate] = useState(() => todayLocal());
  const [form, setForm] = useState(() => ({
    patientId: '',
    appointmentType: 'OPD Consultation',
    date: todayLocal(),
    timeSlot: DEFAULT_SLOT,
    therapistOrDoctor: '',
    notes: '',
  }));

  // Start with the first patient and the signed-in user.
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      patientId: patients.some((patient) => patient.id === prev.patientId)
        ? prev.patientId
        : patients[0]?.id ?? '',
      therapistOrDoctor: prev.therapistOrDoctor || displayName(session?.user ?? null, ''),
    }));
  }, [patients, session]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const appointment = await appointmentStore.create(
        createAppointment(form, patients.find((patient) => patient.id === form.patientId))
      );
      await reload();
      setShowModal(false);
      setForm((prev) => ({
        ...prev,
        appointmentType: 'OPD Consultation',
        date: filterDate,
        timeSlot: DEFAULT_SLOT,
        notes: '',
      }));
      setStatusNotice(`Appointment booked for ${appointment.patientName} on ${appointment.date}.`);
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  const toggleStatus = async (id: string, status: Appointment['status']) => {
    setStatusNotice('');
    try {
      await appointmentStore.update(id, { status });
      await reload();
    } catch (err) {
      setStatusNotice(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="min-h-screen bg-slate-950" />;
  }

  const filteredAppointments = appointments.filter((appointment) => appointment.date === filterDate);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Centralized Shared Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="flex justify-between items-center mb-8 gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
                Tenant ID: {activeHospitalId}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">📅 Daily OPD & Therapy Scheduler</h2>
            <p className="text-slate-400 text-sm mt-1">
              Manage doctor consultations, therapy room bookings, and attending staff
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-lg shadow-lg shadow-emerald-900/30 transition-colors"
          >
            + Book Appointment
          </button>
        </header>

        {statusNotice && (
          <div className="mb-6 p-3.5 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
            {statusNotice}
          </div>
        )}

        {/* Date Selector & Summary */}
        <div className="flex justify-between items-center bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-6 gap-4 flex-wrap">
          <div className="flex items-center space-x-3">
            <label className="text-xs font-semibold text-slate-400 uppercase">Select Date:</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-emerald-400 font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center space-x-4 text-xs font-medium">
            <span className="text-slate-400">
              Total Today: <strong className="text-slate-100">{filteredAppointments.length}</strong>
            </span>
            <span className="text-emerald-400">
              Scheduled:{' '}
              <strong className="text-emerald-300">
                {filteredAppointments.filter((a) => a.status === 'SCHEDULED').length}
              </strong>
            </span>
            <span className="text-slate-400">
              Completed:{' '}
              <strong className="text-slate-200">
                {filteredAppointments.filter((a) => a.status === 'COMPLETED').length}
              </strong>
            </span>
          </div>
        </div>

        {/* Appointments List View */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-slate-400 text-sm">Loading appointment schedule...</div>
          ) : filteredAppointments.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              No appointments scheduled for {filterDate} in {activeHospitalId}. Click above to add a consultation slot.
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="p-6 hover:bg-slate-800/40 transition-colors flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-3 flex-wrap gap-y-1">
                      <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/20">
                        {apt.timeSlot}
                      </span>
                      <h3 className="font-bold text-slate-100 text-base">{apt.patientName}</h3>
                      <span className="text-xs font-mono text-slate-400">({apt.uhid})</span>
                    </div>

                    <p className="text-sm font-semibold text-slate-200">{apt.appointmentType}</p>
                    <p className="text-xs text-slate-400">
                      Assigned To: <strong className="text-slate-300">{apt.therapistOrDoctor}</strong>
                      {apt.notes && <span> — {apt.notes}</span>}
                    </p>
                  </div>

                  {/* Actions & Status Pill */}
                  <div className="flex items-center space-x-3">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${
                        apt.status === 'COMPLETED'
                          ? 'bg-slate-800 text-slate-300 border-slate-700'
                          : apt.status === 'CANCELLED'
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}
                    >
                      {apt.status}
                    </span>

                    {apt.status === 'SCHEDULED' && (
                      <button
                        type="button"
                        onClick={() => toggleStatus(apt.id, 'COMPLETED')}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-medium transition-colors"
                      >
                        ✓ Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* New Appointment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold text-emerald-400 mb-4">Book Clinical / Therapy Slot</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Select Patient</label>
                <select
                  value={form.patientId}
                  onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {patients.length === 0 ? (
                    <option value="">Walk-in / Unregistered Patient</option>
                  ) : (
                    patients.map((p) => {
                      const displayName = p.fullName || 'Patient';
                      return (
                        <option key={p.id} value={p.id}>
                          {displayName} ({p.uhid})
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Service / Procedure</label>
                <select
                  value={form.appointmentType}
                  onChange={(e) => setForm({ ...form, appointmentType: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="OPD Consultation">OPD Consultation</option>
                  <option value="Abhyanga + Swedana (Therapy Room 1)">Abhyanga + Swedana (Therapy Room 1)</option>
                  <option value="Shirodhara Protocol (Therapy Room 2)">Shirodhara Protocol (Therapy Room 2)</option>
                  <option value="Vamana / Virechana Panchakarma Session">Vamana / Virechana Panchakarma Session</option>
                  <option value="Basti / Nasya Session">Basti / Nasya Session</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Time Slot</label>
                  <select
                    value={form.timeSlot}
                    onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="09:00 AM - 09:30 AM">09:00 AM - 09:30 AM</option>
                    <option value="10:00 AM - 10:30 AM">10:00 AM - 10:30 AM</option>
                    <option value="11:00 AM - 12:15 PM">11:00 AM - 12:15 PM</option>
                    <option value="02:00 PM - 02:30 PM">02:00 PM - 02:30 PM</option>
                    <option value="04:00 PM - 05:15 PM">04:00 PM - 05:15 PM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Assigned Physician / Staff</label>
                <input
                  type="text"
                  required
                  value={form.therapistOrDoctor}
                  onChange={(e) => setForm({ ...form, therapistOrDoctor: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Notes / Special Instructions</label>
                <input
                  type="text"
                  placeholder="e.g. Ensure required oil / room setup is ready"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-slate-400 text-sm hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors shadow-lg shadow-emerald-900/30"
                >
                  Confirm Appointment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}