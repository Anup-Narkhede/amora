'use client';

import React, { useEffect, useState } from 'react';
import { useActiveHospitalId } from '@/lib/hooks';
import {
  setActiveHospitalId,
  getHospitalDirectory,
  registerNewHospital,
  verifyCurrentTenantLicense,
  type HospitalProfile,
  type LicenseMetadata,
} from '@/services/tenantStorage';

export default function TenantSwitcher() {
  const activeId = useActiveHospitalId() ?? '';
  const [hospitals, setHospitals] = useState<HospitalProfile[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState<LicenseMetadata | null>(null);
  const [switcherError, setSwitcherError] = useState('');

  // New Hospital Form States
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    setHospitals(getHospitalDirectory());
    setLicenseStatus(verifyCurrentTenantLicense());
    setSwitcherError('');
  }, [activeId]);

  // Each hospital has its own session, so switching asks for a sign-in unless one is already open.
  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value && e.target.value !== activeId) setActiveHospitalId(e.target.value);
  };

  const handleCreateTenant = (e: React.FormEvent) => {
    e.preventDefault();
    setSwitcherError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setSwitcherError('Hospital / Clinic Name is required.');
      return;
    }

    try {
      const newId = registerNewHospital({
        name: trimmedName,
        city: city.trim() || 'Pune',
        phone: phone.trim(),
        address: address.trim(),
      });

      setActiveHospitalId(newId);
      setShowModal(false);
      setName('');
      setCity('');
      setPhone('');
      setAddress('');
    } catch (err: any) {
      console.error('Failed to register new hospital:', err);
      setSwitcherError(err?.message || 'Unable to register new hospital tenant.');
    }
  };

  return (
    <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs shadow-lg">
      {/* Active Hospital Dropdown Switcher */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase block">
            Active SaaS Tenant / Facility:
          </span>
          <select
            value={activeId}
            onChange={handleSelectChange}
            className="mt-1 bg-[#070b14] border border-emerald-800/80 text-emerald-300 font-black px-3 py-1.5 rounded-xl text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                🏥 {h.name} ({h.city}) [{h.id}]
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setSwitcherError('');
            setShowModal(true);
          }}
          className="ml-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl transition-colors shadow"
        >
          + New Tenant
        </button>

        {switcherError && (
          <span className="text-rose-300 bg-rose-950/80 border border-rose-800 px-2.5 py-1 rounded-lg font-semibold">
            {switcherError}
          </span>
        )}
      </div>

      {/* License Status Badge */}
      {licenseStatus && (
        <div
          className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
            licenseStatus.isExpired
              ? 'bg-rose-950/80 border-rose-800 text-rose-300'
              : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          <span className="text-sm">🔑</span>
          <div>
            <span className="font-bold block text-[10px] uppercase text-slate-400">
              License Status:
            </span>
            <span className="font-bold text-white">{licenseStatus.statusMessage}</span>
          </div>
        </div>
      )}

      {/* Register New Tenant Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Onboard New Hospital Tenant
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="space-y-3.5">
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Hospital / Clinic Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Multispecialty Hospital"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">City / Region</label>
                  <input
                    type="text"
                    placeholder="e.g. Mumbai"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="10-digit"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Complete Address</label>
                <textarea
                  rows={2}
                  placeholder="Street address..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold uppercase shadow"
                >
                  Create & Switch Tenant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}