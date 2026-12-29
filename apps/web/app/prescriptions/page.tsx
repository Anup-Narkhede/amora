'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { patientStore } from '@/features/patients/store';
import { blankMedication, type Medication, type Prescription } from '@/features/prescriptions/logic';
import { prescriptionStore } from '@/features/prescriptions/store';
import { displayName } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { EMPTY_SETTINGS } from '@/features/settings/logic';
import { useFacility } from '@/features/settings/useFacility';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

export default function PrescriptionsPage() {
  const router = useRouter();
  const session = useSession();
  const hospitalId = session?.hospitalId ?? null;
  const activeHospitalId = hospitalId ?? '';
  const facilityInfo = useFacility() ?? EMPTY_SETTINGS;
  const { data: patients, loading: patientsLoading } = useCollection(hospitalId, patientStore);
  const { data: prescriptions, loading, error: loadError, reload } = useCollection(hospitalId, prescriptionStore);

  const [showModal, setShowModal] = useState(false);
  const [selectedRxForPrint, setSelectedRxForPrint] = useState<Prescription | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [actionNotice, setStatusNotice] = useState('');
  const statusNotice = actionNotice || loadError;

  // Form states
  const [chosenPatientId, setPatientId] = useState('');
  const selectedPatient = patients.find((patient) => patient.id === chosenPatientId) ?? patients[0];
  const patientId = selectedPatient?.id ?? '';
  const [typedDoctorName, setDoctorName] = useState<string | null>(null);
  const doctorName = typedDoctorName ?? displayName(session?.user ?? null, '');
  const [diagnosis, setDiagnosis] = useState('');
  const [instructions, setInstructions] = useState('');
  const [medications, setMedications] = useState<Medication[]>(() => [blankMedication()]);

  const handleAddMedicationRow = () => setMedications((prev) => [...prev, blankMedication()]);

  const handleRemoveMedicationRow = (id: string) =>
    setMedications((prev) => (prev.length > 1 ? prev.filter((medication) => medication.id !== id) : prev));

  const handleUpdateMedication = (id: string, field: keyof Medication, value: string | number) =>
    setMedications((prev) =>
      prev.map((medication) => (medication.id === id ? { ...medication, [field]: value } : medication))
    );

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setStatusNotice('');
    try {
      const prescription = await prescriptionStore.create({
        patientId,
        doctorName,
        diagnosis,
        instructions,
        medications,
      });
      await reload();
      setShowModal(false);
      setDiagnosis('');
      setInstructions('');
      setMedications([blankMedication()]);
      setStatusNotice(`Prescription issued for ${prescription.patientName}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return <div className="bg-slate-950 min-h-screen" />;
  }

  return (
    <div className="p-8 space-y-8 bg-slate-950 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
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
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            📝 Prescriptions & Rx Builder
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {facilityInfo.hospitalName} • Electronic Rx Generation (Isolated per Facility)
          </p>
        </div>
        <button
          type="button"
          disabled={patientsLoading}
          onClick={() => {
            setError('');
            setShowModal(true);
          }}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors shadow-lg shadow-emerald-900/20"
        >
          + Create New Rx Prescription
        </button>
      </div>

      {statusNotice && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold rounded-xl">
          {statusNotice}
        </div>
      )}

      {/* Prescription List */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 font-semibold text-xs uppercase tracking-wider text-slate-400">
          Issued Prescriptions ({prescriptions.length})
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading prescriptions...</div>
        ) : prescriptions.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No prescriptions issued yet for this facility. Click &quot;Create New Rx Prescription&quot; to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Patient Name</th>
                  <th className="p-4">Physician</th>
                  <th className="p-4">Clinical Diagnosis</th>
                  <th className="p-4">Medicines Count</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {prescriptions.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-4 text-slate-400 font-mono">
                      {new Date(rx.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-4 font-semibold text-slate-200">
                      {rx.patient?.name || rx.patientName || 'Registered Patient'}
                    </td>
                    <td className="p-4 text-slate-300">{rx.doctorName}</td>
                    <td className="p-4 text-emerald-400 font-medium">{rx.diagnosis || 'General Consultation'}</td>
                    <td className="p-4 font-mono text-slate-300">{rx.medications?.length || 0} items</td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRxForPrint(rx)}
                        className="px-3 py-1 bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-300 rounded text-[11px] font-medium transition-colors"
                      >
                        🖨️ View & Print Rx
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Prescription Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-3xl shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Generate Prescription (Rx)
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleSavePrescription} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Select Patient *</label>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {patients.length === 0 ? (
                      <option value="">No patients found. Register patient first.</option>
                    ) : (
                      patients.map((p) => {
                        const labelName = p.fullName || 'Patient';
                        const metaParts = [
                          p.uhid,
                          p.age ? `${p.age}y` : null,
                          p.gender,
                        ].filter(Boolean);
                        return (
                          <option key={p.id} value={p.id}>
                            {labelName} {metaParts.length > 0 ? `(${metaParts.join(' / ')})` : ''}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Attending Physician *</label>
                  <input
                    type="text"
                    required
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Diagnosis / Clinical Notes *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amavata / Joint Stiffness / Pitta Imbalance"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Dynamic Formulations List */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold uppercase text-slate-300">Prescribed Formulations</span>
                  <button
                    type="button"
                    onClick={handleAddMedicationRow}
                    className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    + Add Medicine
                  </button>
                </div>

                {medications.map((med) => (
                  <div key={med.id} className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <label className="block text-[10px] text-slate-500 uppercase">Medicine Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Yograj Guggulu"
                          value={med.medicineName}
                          onChange={(e) => handleUpdateMedication(med.id, 'medicineName', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-slate-100"
                        />
                      </div>

                      <div className="col-span-3">
                        <label className="block text-[10px] text-slate-500 uppercase">Form</label>
                        <select
                          value={med.dosageForm}
                          onChange={(e) => handleUpdateMedication(med.id, 'dosageForm', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-slate-100"
                        >
                          <option value="Vati / Tablet">Vati / Tablet</option>
                          <option value="Churna / Powder">Churna / Powder</option>
                          <option value="Asava / Arishta">Asava / Arishta</option>
                          <option value="Taila / Oil">Taila / Oil</option>
                          <option value="Kwath / Decoction">Kwath / Decoction</option>
                        </select>
                      </div>

                      <div className="col-span-2">
                        <label className="block text-[10px] text-slate-500 uppercase">Dose</label>
                        <input
                          type="text"
                          value={med.dosage}
                          onChange={(e) => handleUpdateMedication(med.id, 'dosage', e.target.value)}
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-slate-100 font-mono"
                        />
                      </div>

                      <div className="col-span-2">
                        <label className="block text-[10px] text-slate-500 uppercase">Days</label>
                        <input
                          type="number"
                          min="1"
                          value={med.durationDays}
                          onChange={(e) => handleUpdateMedication(med.id, 'durationDays', Number(e.target.value))}
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-slate-100 font-mono"
                        />
                      </div>

                      <div className="col-span-1 flex items-end justify-center">
                        {medications.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicationRow(med.id)}
                            className="text-rose-400 hover:text-rose-300 text-xs pb-1.5"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <input
                        type="text"
                        placeholder="Timing & Anupana (e.g. After Meals with Luke Warm Milk/Water)"
                        value={med.timing}
                        onChange={(e) => handleUpdateMedication(med.id, 'timing', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-900 border border-slate-800/80 rounded text-[11px] text-slate-300"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Dietary & Lifestyle Advice (Pathya-Apathya)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Avoid cold drinks, sour food, maintain regular sleep routine..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || patients.length === 0}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-lg text-xs font-medium transition-colors shadow-lg shadow-emerald-900/20"
                >
                  {submitting ? 'Saving Prescription...' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print View Sheet Modal */}
      {selectedRxForPrint && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-white text-slate-900 rounded-2xl p-8 w-full max-w-2xl shadow-2xl space-y-6">
            <div className="border-b-2 border-emerald-600 pb-4 flex justify-between items-start">
              <div>
                <h1 className="text-xl font-bold text-emerald-800 uppercase">
                  {facilityInfo.hospitalName}
                </h1>
                <p className="text-xs text-slate-600">{facilityInfo.tagline}</p>
                {facilityInfo.address && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{facilityInfo.address}</p>
                )}
              </div>
              <div className="text-right text-xs text-slate-500">
                <p className="font-bold text-slate-800">{selectedRxForPrint.doctorName}</p>
                <p>Date: {new Date(selectedRxForPrint.createdAt).toLocaleDateString()}</p>
                {facilityInfo.phone && <p>Tel: {facilityInfo.phone}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-slate-100 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 uppercase">Patient Name:</span>{' '}
                <strong className="text-slate-900">
                  {selectedRxForPrint.patient?.name || selectedRxForPrint.patientName || 'Patient'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 uppercase">Diagnosis:</span>{' '}
                <strong className="text-emerald-700">{selectedRxForPrint.diagnosis}</strong>
              </div>
            </div>

            <div>
              <div className="text-sm font-bold text-emerald-800 mb-2 border-b border-slate-200 pb-1">
                Rx Prescribed Medicines
              </div>
              <ul className="divide-y divide-slate-200 text-xs">
                {selectedRxForPrint.medications?.map((m, idx) => (
                  <li key={m.id || idx} className="py-2.5 flex justify-between items-start">
                    <div>
                      <p className="font-bold text-slate-900">
                        {idx + 1}. {m.medicineName} ({m.dosageForm})
                      </p>
                      <p className="text-slate-600 text-[11px]">{m.timing}</p>
                    </div>
                    <div className="text-right font-mono font-bold text-emerald-700">
                      {m.dosage} × {m.durationDays} Days
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {selectedRxForPrint.instructions && (
              <div className="text-xs bg-amber-50 p-3 rounded-lg border border-amber-200">
                <span className="font-bold text-amber-900">Advice / Pathya:</span>{' '}
                {selectedRxForPrint.instructions}
              </div>
            )}

            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedRxForPrint(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-medium"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-medium shadow-md"
              >
                🖨️ Print Prescription Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}