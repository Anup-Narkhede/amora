'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { calculateAge, createPatient } from '@/features/patients/logic';
import { patientStore } from '@/features/patients/store';
import { useSession } from '@/features/session/useSession';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const BLANK_FORM = { firstName: '', lastName: '', dob: '', gender: 'MALE', phone: '', email: '' };

export default function PatientDirectoryPage() {
  const router = useRouter();
  const session = useSession('opd');
  const activeHospitalId = session?.hospitalId ?? '';
  const { data: patients, loading, error, reload } = useCollection(session?.hospitalId ?? null, patientStore);

  const [notice, setNotice] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(BLANK_FORM);
  const calculatedAge = calculateAge(formData.dob);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      const { firstName, lastName, ...rest } = formData;
      const patient = await patientStore.create((existing) =>
        createPatient({ ...rest, fullName: `${firstName} ${lastName}` }, existing)
      );
      await reload();
      setIsModalOpen(false);
      setFormData(BLANK_FORM);
      setNotice(`Patient ${patient.fullName} (${patient.uhid}) registered successfully.`);
    } catch (err) {
      setNotice(errorMessage(err));
    }
  };

  if (!session) {
    return <div className="min-h-screen bg-[#070b14]" />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded border border-emerald-800">
            Tenant ID: {activeHospitalId}
          </span>
          <h1 className="text-3xl font-bold text-white tracking-tight mt-1">
            Patient Directory & EHR
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage patient records and clinical history isolated per facility
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold px-4 py-2.5 rounded-lg transition-colors text-sm"
          >
            &larr; Dashboard
          </button>
          <button
            type="button"
            onClick={() => {
              setNotice('');
              setIsModalOpen(true);
            }}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2.5 rounded-lg transition-colors text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/10"
          >
            + Register Patient
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
          {notice}
        </div>
      )}

      {/* Main Table View */}
      <div className="bg-[#0b1120] border border-slate-800/80 rounded-xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading patient directory...</div>
        ) : error ? (
          <div className="p-6 bg-red-950/30 border border-red-900/50 text-red-300 text-sm">
            {error}
          </div>
        ) : patients.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No patient records found for this facility. Click{' '}
            <strong>+ Register Patient</strong> to add your first patient.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0f172a] border-b border-slate-800 text-slate-300 uppercase font-semibold text-xs tracking-wider">
                <tr>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">UHID</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">Gender</th>
                  <th className="px-6 py-4">Care Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-normal text-slate-200">
                {patients.map((patient) => (
                  <tr key={patient.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 font-semibold text-white capitalize">
                      {patient.fullName || 'Patient Record'}
                    </td>
                    <td className="px-6 py-4 font-mono text-emerald-400 text-xs">
                      {patient.uhid || patient.id}
                    </td>
                    <td className="px-6 py-4 text-slate-300 font-mono">
                      {patient.phone || 'N/A'}
                    </td>
                    <td className="px-6 py-4 uppercase text-slate-300">
                      {patient.gender || 'N/A'}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`border text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                          String(patient.careStatus || '').includes('IPD')
                            ? 'bg-amber-950 text-amber-300 border-amber-800'
                            : String(patient.careStatus || '').includes('Settled')
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : String(patient.careStatus || '').includes('Discharged')
                                ? 'bg-purple-950 text-purple-300 border-purple-800'
                                : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {patient.careStatus || 'OPD Outpatient'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/patients/${patient.id}`)}
                        className="text-emerald-400 hover:text-emerald-300 font-semibold text-sm hover:underline"
                      >
                        View EHR &rarr;
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registration Modal Overlay */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0f172a] border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-6">
            <h2 className="text-xl font-bold text-white">Register New Patient</h2>

            <form onSubmit={handleSavePatient} className="space-y-4">
              {/* First & Last Name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    required
                    value={formData.firstName}
                    onChange={handleInputChange}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    required
                    value={formData.lastName}
                    onChange={handleInputChange}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* DOB & Calculated Age */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    name="dob"
                    value={formData.dob}
                    onChange={handleInputChange}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Calculated Age
                  </label>
                  <div className="w-full bg-[#090d16] border border-slate-800 rounded-lg px-3 py-2 text-sm text-emerald-400 font-bold">
                    {calculatedAge ?? '--'}
                  </div>
                </div>
              </div>

              {/* Gender & Phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Gender *</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full bg-[#1e293b] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm rounded-lg font-semibold transition-colors"
                >
                  Save Patient Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}