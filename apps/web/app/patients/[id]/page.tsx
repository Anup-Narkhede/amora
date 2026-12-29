'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { admitToRoom } from '@/features/ipd/service';
import * as patientLogic from '@/features/patients/logic';
import {
  consultationStore,
  dischargeSummaryStore,
  patientStore,
  type DischargeSummary,
} from '@/features/patients/store';
import type { Consultation, Patient } from '@/features/patients/types';
import { roomStore } from '@/features/rooms/store';
import type { Room } from '@/features/rooms/types';
import { displayName, isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { EMPTY_SETTINGS } from '@/features/settings/logic';
import { useFacility } from '@/features/settings/useFacility';
import { formatPhysicianDisplay } from '@/features/staff/logic';
import { formatDate, formatTime } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';
import { newId } from '@/lib/ids';

const NAADI_PARIKSHA = 'Vata-Pitta Pradhan';
const PRAKRITI = 'Pitta-Kapha';
const AGNI = 'Mandagni';
const PATHYA_RULES = 'Take warm freshly cooked food. Avoid cold water, curd, and night shifts.';

const blankRxLine = () => ({
  id: newId('rx-line'),
  medicineName: '',
  dosage: '1-0-1',
  timing: 'After Food',
  durationDays: '7',
  anupana: 'Warm Water',
});

/** "120/80" → "120/80 mmHg", leaving a unit the user already typed. */
const withUnit = (value: string, unit: string) =>
  !value.trim() ? 'N/A' : value.includes(unit) ? value.trim() : `${value.trim()} ${unit}`;

interface Chart {
  patient: Patient | null;
  consultations: Consultation[];
  dischargeSummary: DischargeSummary | null;
  rooms: Room[];
}

async function loadChart(patientId: string): Promise<Chart> {
  const [patient, rooms] = await Promise.all([patientStore.get(patientId), roomStore.list()]);
  if (!patient) return { patient, consultations: [], dischargeSummary: null, rooms };
  const [consultations, dischargeSummary] = await Promise.all([
    consultationStore(patient).list(),
    dischargeSummaryStore(patient).get(),
  ]);
  return { patient, consultations, dischargeSummary, rooms };
}

export default function PatientDetailPage() {
  const router = useRouter();
  const patientId = decodeURIComponent(String(useParams()?.id ?? ''));
  const session = useSession('opd');
  const activeHospitalId = session?.hospitalId ?? '';
  const activeDoctor = session?.user ?? null;
  const hospitalInfo = useFacility() ?? { ...EMPTY_SETTINGS, city: '' };

  const { data, loading, error, reload } = useQuery<Chart>(
    session && `${session.hospitalId}/${patientId}`,
    () => loadChart(patientId),
    { patient: null, consultations: [], dischargeSummary: null, rooms: [] }
  );
  const { patient, consultations, dischargeSummary, rooms: availableRooms } = data;

  const [actionNotice, setNotice] = useState('');
  const notice = actionNotice || error;
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [activePrintConsultId, setActivePrintConsultId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');

  // NABH OPD form
  const [rawBp, setRawBp] = useState('120/80');
  const [rawTemp, setRawTemp] = useState('98.5');
  const [rawPulse, setRawPulse] = useState('78');
  const [rawWeight, setRawWeight] = useState('70');
  const [respRate, setRespRate] = useState('18');
  const [complaints, setComplaints] = useState('');
  const [historyOfPresentIllness, setHistoryOfPresentIllness] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescriptions, setPrescriptions] = useState(() => [blankRxLine()]);

  const canPrescribe = isPhysicianOrAdmin(activeDoctor);
  const isHospitalized = patientLogic.isHospitalized(patient?.careStatus);
  const isPendingSettlement = patientLogic.isPendingSettlement(patient?.careStatus);
  const isDischarged = Boolean(patient?.careStatus.includes('Discharged'));

  const handleOpenAdmitModal = async () => {
    setNotice('');
    await reload();
    const free = availableRooms.find((room) => room.occupiedBeds < room.bedCapacity);
    setSelectedRoomId((free ?? availableRooms[0])?.id ?? '');
    setShowAdmitModal(true);
  };

  const handleOpenBlankConsultModal = () => {
    if (!canPrescribe) {
      setNotice(
        'Clinical Access Denied: Clinical diagnosis and prescription privileges are restricted to registered medical practitioners (BAMS Physicians / Doctors).'
      );
      return;
    }
    setNotice('');
    setComplaints('');
    setHistoryOfPresentIllness('');
    setDiagnosis('');
    setPrescriptions([blankRxLine()]);
    setShowConsultModal(true);
  };

  const handleAddRxLine = () => setPrescriptions((lines) => [...lines, blankRxLine()]);

  const handleRemoveRxLine = (id: string) =>
    setPrescriptions((lines) => lines.filter((line) => line.id !== id));

  const handleRxChange = (id: string, field: string, value: string) =>
    setPrescriptions((lines) => lines.map((line) => (line.id === id ? { ...line, [field]: value } : line)));

  const handleSaveConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !canPrescribe) {
      setNotice('Action Blocked: Unauthorized clinical signature.');
      return;
    }
    try {
      await consultationStore(patient).create({
        id: newId('consult'),
        date: formatDate(),
        time: formatTime(),
        bp: withUnit(rawBp, 'mmHg'),
        temperature: withUnit(rawTemp, '°F'),
        pulse: withUnit(rawPulse, 'bpm'),
        weight: withUnit(rawWeight, 'kg'),
        respRate: `${respRate} /min`,
        complaints: complaints.trim(),
        historyOfPresentIllness: historyOfPresentIllness.trim(),
        naadiPariksha: NAADI_PARIKSHA,
        prakriti: PRAKRITI,
        agni: AGNI,
        diagnosis: diagnosis.trim(),
        pathyaFollow: PATHYA_RULES,
        prescriptions: prescriptions.filter((line) => line.medicineName.trim()),
        attendingPhysician: formatPhysicianDisplay(
          displayName(activeDoctor, ''),
          activeDoctor?.credentials || activeDoctor?.roleType,
          hospitalInfo.primaryPhysician
        ),
      });
      await reload();
      setShowConsultModal(false);
    } catch (err) {
      setNotice(errorMessage(err));
    }
  };

  const handleConfirmIPDAdmission = async () => {
    try {
      const { room } = await admitToRoom(patientId, selectedRoomId);
      setNotice(
        `Patient admitted to Room ${room.roomNumber} (${room.roomType}) and room master updated.`
      );
      setShowAdmitModal(false);
    } catch (err) {
      setNotice(errorMessage(err));
    }
    await reload();
  };

  const handlePrintSingleConsultation = (consultId: string) => {
    setActivePrintConsultId(consultId);
    setTimeout(() => {
      window.print();
      setActivePrintConsultId(null);
    }, 150);
  };

  if (!session || loading) {
    return (
      <div className="min-h-screen bg-[#070b14] text-slate-400 p-8 text-xs">
        Loading patient record...
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-screen bg-[#070b14] text-slate-200 p-8 space-y-4">
        <button
          type="button"
          onClick={() => router.push('/')}
          className="text-emerald-400 text-xs font-bold hover:underline block uppercase tracking-wider"
        >
          &larr; Back to Main Dashboard
        </button>
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-6 text-xs text-slate-400">
          {error || (
            <>
              Patient record not found in active facility (
              <span className="font-mono text-emerald-400">{activeHospitalId}</span>).
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="patient-page-root min-h-screen bg-[#070b14] text-slate-100 p-6 md:p-8 space-y-6">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body,
          html,
          .patient-page-root,
          .patient-page-container {
            background-color: #ffffff !important;
            background: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          header,
          nav,
          footer,
          .no-print {
            display: none !important;
          }
          .consultation-card {
            display: none !important;
          }
          .consultation-card.print-active {
            display: block !important;
            background-color: #ffffff !important;
            background: #ffffff !important;
            color: #0f172a !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            overflow-wrap: break-word !important;
            word-break: break-word !important;
          }
          .consultation-card.print-active * {
            box-shadow: none !important;
            max-width: 100% !important;
          }
          .consultation-card.print-active table {
            width: 100% !important;
            table-layout: fixed !important;
          }
          .consultation-card.print-active th,
          .consultation-card.print-active td {
            overflow-wrap: break-word !important;
            word-break: break-word !important;
          }
        }
      `}</style>

      {notice && (
        <div className="no-print bg-amber-950/70 border border-amber-700 text-amber-200 p-3 rounded-xl text-xs font-semibold">
          {notice}
        </div>
      )}

      {/* Single-Patient Header Profile Bar */}
      <div className="no-print bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 shadow-lg space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="text-emerald-400 text-xs font-bold hover:underline mb-2 block uppercase tracking-wider"
            >
              &larr; Back to Main Dashboard
            </button>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-black text-white capitalize">{patient?.fullName}</h1>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${
                  isHospitalized
                    ? 'bg-amber-950 text-amber-300 border-amber-800'
                    : isDischarged
                      ? 'bg-purple-950 text-purple-300 border-purple-800'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                }`}
              >
                {patient?.careStatus || 'OPD Outpatient'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              UHID:{' '}
              <span className="text-emerald-400 font-bold">{patient?.uhid || patient?.id}</span>{' '}
              • Phone: <span className="text-slate-200">{patient?.phone}</span> • Facility:{' '}
              <span className="text-emerald-300">{activeHospitalId}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(isPendingSettlement || dischargeSummary) && (
              <button
                type="button"
                onClick={() => router.push('/billing')}
                className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 py-2 rounded-lg text-xs uppercase tracking-wider shadow-md flex items-center gap-1.5"
              >
                <span>💳</span>{' '}
                {isPendingSettlement ? 'Settle Discharge Bill' : 'Open Billing Ledger'}
              </button>
            )}

            {(isHospitalized || dischargeSummary) && (
              <button
                type="button"
                onClick={() => router.push(`/ipd/${patient.id}`)}
                className="bg-amber-700 hover:bg-amber-600 text-white font-bold px-3.5 py-2 rounded-lg text-xs uppercase tracking-wider shadow-md flex items-center gap-1.5"
              >
                <span>🛏️</span> {isHospitalized ? 'Open IPD Command Center' : 'View Past IPD Chart'}
              </button>
            )}

            {!isHospitalized && (
              <button
                type="button"
                onClick={handleOpenAdmitModal}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3.5 py-2 rounded-lg text-xs uppercase tracking-wider"
              >
                <span>🏥</span> Admit to IPD Ward
              </button>
            )}

            {canPrescribe ? (
              <button
                type="button"
                onClick={handleOpenBlankConsultModal}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-lg text-xs uppercase tracking-wider shadow-md flex items-center gap-1.5"
              >
                <span>🩺</span> + Start OPD Consultation
              </button>
            ) : (
              <span className="bg-amber-950/60 border border-amber-800 text-amber-300 text-[10px] font-bold px-3 py-2 rounded-lg uppercase">
                🔒 Rx Restricted to Doctors
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Discharge Summary Snapshot (if available) */}
      {dischargeSummary && (
        <div className="no-print bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 shadow-lg space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-xs font-bold text-purple-300 uppercase tracking-wider">
              📄 Discharge Summary Record
            </h2>
            {dischargeSummary.dischargedAt && (
              <span className="font-mono text-slate-400 text-[11px]">
                Discharged: {dischargeSummary.dischargedAt}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {dischargeSummary.finalDiagnosis && (
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Final Diagnosis
                </span>
                <span className="text-white font-semibold">{dischargeSummary.finalDiagnosis}</span>
              </div>
            )}
            {dischargeSummary.dischargeAdvice && (
              <div className="md:col-span-2">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Discharge &amp; Follow-Up Advice
                </span>
                <span className="text-slate-300">{dischargeSummary.dischargeAdvice}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* OPD Consultations List Container */}
      <div className="patient-page-container bg-[#0b1120] border border-slate-800/80 rounded-xl p-5 space-y-5 shadow-lg">
        <div className="no-print flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
            <span>📋</span> Clinical OPD Prescriptions &amp; Consultation Notes ({consultations.length})
          </h2>
          {canPrescribe && (
            <button
              type="button"
              onClick={handleOpenBlankConsultModal}
              className="bg-emerald-950 text-emerald-300 border border-emerald-800 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-900"
            >
              + New Consultation Note
            </button>
          )}
        </div>

        {consultations.length === 0 ? (
          <div className="no-print p-6 text-center text-slate-500 text-xs italic">
            No OPD consultations recorded yet.
          </div>
        ) : (
          <div className="space-y-4">
            {consultations.map((c, idx) => {
              const formattedPhysician = formatPhysicianDisplay(
                c.attendingPhysician,
                '',
                hospitalInfo.primaryPhysician
              );
              const parenIndex = formattedPhysician.indexOf('(');
              const doctorHeadingName =
                parenIndex > -1
                  ? formattedPhysician.slice(0, parenIndex).trim()
                  : formattedPhysician;
              const doctorHeadingCreds =
                parenIndex > -1 ? formattedPhysician.slice(parenIndex).trim() : '';

              return (
                <div
                  key={c.id || idx}
                  className={`consultation-card bg-[#070b14] border border-slate-800/70 rounded-xl p-5 space-y-3.5 ${
                    activePrintConsultId === c.id ? 'print-active' : ''
                  }`}
                >
                  {/* Dynamically Branded Letterhead Header on Print */}
                  <div className="hidden print:block border-b-2 border-emerald-800 pb-2.5 mb-3">
                    <div className="flex items-start gap-3 mb-2">
                      {hospitalInfo.logoBase64 && (
                        <img
                          src={hospitalInfo.logoBase64}
                          alt="Logo"
                          className="w-11 h-11 object-contain rounded shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h1 className="text-base font-black text-emerald-900 uppercase tracking-wide">
                          {hospitalInfo.hospitalName}
                        </h1>
                        <p className="text-[10px] text-slate-600 font-medium">
                          {hospitalInfo.tagline}
                        </p>
                        <p className="text-[10px] text-slate-700">
                          {hospitalInfo.address} | Phone: {hospitalInfo.phone}
                        </p>
                        <p className="text-[10px] font-bold text-slate-800">
                          GSTIN: {hospitalInfo.gstin} | Reg No: {hospitalInfo.registrationNo} |
                          Attending Physician: {formattedPhysician}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-between items-center gap-2 text-[11px] mt-2 pt-2 border-t border-slate-300 font-medium text-slate-900">
                      <span>
                        <strong>Patient:</strong> {patient?.fullName} ({patient?.gender})
                      </span>
                      <span>
                        <strong>UHID:</strong> {patient?.uhid || patient?.id}
                      </span>
                      <span>
                        <strong>Phone:</strong> {patient?.phone}
                      </span>
                    </div>
                  </div>

                  <div className="no-print flex justify-between items-center text-xs text-slate-400 border-b border-slate-800/60 pb-2.5">
                    <span className="font-bold text-white text-xs">
                      Consultation #{consultations.length - idx} • {c.date} at {c.time}
                    </span>

                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-semibold">{formattedPhysician}</span>
                      <button
                        type="button"
                        onClick={() => handlePrintSingleConsultation(c.id)}
                        className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors shadow flex items-center gap-1.5 uppercase tracking-wider"
                      >
                        <span>🖨️</span> Print Prescription
                      </button>
                    </div>
                  </div>

                  {/* Vitals Ribbon */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 bg-[#0b1120] p-2.5 rounded-lg border border-slate-800 text-xs font-mono print:bg-white print:border print:border-slate-300 print:text-slate-900 print:p-2 print:gap-2">
                    <div>
                      <span className="text-slate-400 print:text-slate-600">BP:</span>{' '}
                      <span className="text-white font-bold print:text-slate-900">{c.bp}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 print:text-slate-600">Temp:</span>{' '}
                      <span className="text-white font-bold print:text-slate-900">
                        {c.temperature}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 print:text-slate-600">Pulse:</span>{' '}
                      <span className="text-white font-bold print:text-slate-900">{c.pulse}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 print:text-slate-600">Weight:</span>{' '}
                      <span className="text-white font-bold print:text-slate-900">{c.weight}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 print:text-slate-600">Resp Rate:</span>{' '}
                      <span className="text-white font-bold print:text-slate-900">
                        {c.respRate || '18/min'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1 print:text-slate-900">
                    {c.complaints && (
                      <div>
                        <p className="text-slate-400 print:text-slate-600 font-bold uppercase text-[10px]">
                          Presenting Complaints:
                        </p>
                        <p className="text-white font-medium mt-0.5 print:text-slate-900">
                          {c.complaints}
                        </p>
                      </div>
                    )}
                    {c.diagnosis && (
                      <div>
                        <p className="text-slate-400 print:text-slate-600 font-bold uppercase text-[10px]">
                          Clinical Diagnosis (Roga Nidan):
                        </p>
                        <p className="text-emerald-300 font-bold mt-0.5 print:text-slate-900">
                          {c.diagnosis}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Prescribed Medicines Table (Rx) */}
                  {c.prescriptions && c.prescriptions.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/60 print:border-slate-300 space-y-1.5">
                      <p className="text-slate-400 print:text-slate-600 font-bold uppercase text-[10px]">
                        Rx - Prescribed Formulations:
                      </p>
                      <div className="border border-slate-800 rounded-lg overflow-hidden print:border print:border-slate-300 print:rounded-none">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#1e293b] text-slate-300 print:bg-slate-100 print:text-slate-900 font-bold">
                            <tr>
                              <th className="py-2 px-3">Medicine Name</th>
                              <th className="py-2 px-3">Dosage</th>
                              <th className="py-2 px-3">Timing</th>
                              <th className="py-2 px-3">Duration</th>
                              <th className="py-2 px-3">Anupana (Vehicle)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800 print:divide-slate-300">
                            {c.prescriptions.map((rx: any, rxIdx: number) => (
                              <tr key={`${c.id || idx}-${rx.id || rxIdx}-${rx.medicineName}`}>
                                <td className="py-2 px-3 font-bold text-white print:text-slate-900">
                                  {rx.medicineName}
                                </td>
                                <td className="py-2 px-3 text-emerald-400 print:text-slate-900 font-semibold">
                                  {rx.dosage}
                                </td>
                                <td className="py-2 px-3 text-slate-300 print:text-slate-900">
                                  {rx.timing}
                                </td>
                                <td className="py-2 px-3 font-mono text-slate-300 print:text-slate-900">
                                  {rx.durationDays} Days
                                </td>
                                <td className="py-2 px-3 text-amber-300 print:text-slate-900">
                                  {rx.anupana}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Print Footer Signature */}
                  <div className="hidden print:flex justify-between items-end pt-6 mt-4 border-t border-slate-300 text-xs text-slate-900">
                    <div>
                      <p className="text-slate-600 text-[10px]">
                        Take medicines strictly as directed with warm water.
                      </p>
                      <p className="text-slate-600 text-[10px]">
                        Valid for 30 days from date of issue.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">{doctorHeadingName}</p>
                      {doctorHeadingCreds && (
                        <p className="text-slate-600 text-[10px]">{doctorHeadingCreds}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* OPD Consultation Modal */}
      {showConsultModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-6 w-full max-w-4xl shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  NABH OPD Clinical Consultation &amp; Prescription — {patient?.fullName}
                </h2>
                <p className="text-[11px] text-emerald-300 font-bold mt-0.5">
                  Attending Physician Session:{' '}
                  {activeDoctor
                    ? formatPhysicianDisplay(
                        activeDoctor.name || activeDoctor.staffName,
                        activeDoctor.credentials || activeDoctor.roleType,
                        hospitalInfo.primaryPhysician
                      )
                    : hospitalInfo.primaryPhysician}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConsultModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveConsultation} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 bg-[#070b14] p-3 rounded-lg border border-slate-800">
                <div>
                  <label className="block text-slate-400 font-bold mb-1 text-[10px]">
                    BP (mmHg)
                  </label>
                  <input
                    type="text"
                    value={rawBp}
                    onChange={(e) => setRawBp(e.target.value)}
                    className="w-full p-2 bg-[#0b1120] border border-slate-700 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1 text-[10px]">
                    Temp (°F)
                  </label>
                  <input
                    type="text"
                    value={rawTemp}
                    onChange={(e) => setRawTemp(e.target.value)}
                    className="w-full p-2 bg-[#0b1120] border border-slate-700 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1 text-[10px]">
                    Pulse (bpm)
                  </label>
                  <input
                    type="text"
                    value={rawPulse}
                    onChange={(e) => setRawPulse(e.target.value)}
                    className="w-full p-2 bg-[#0b1120] border border-slate-700 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1 text-[10px]">
                    Weight (kg)
                  </label>
                  <input
                    type="text"
                    value={rawWeight}
                    onChange={(e) => setRawWeight(e.target.value)}
                    className="w-full p-2 bg-[#0b1120] border border-slate-700 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1 text-[10px]">
                    Resp Rate (/min)
                  </label>
                  <input
                    type="text"
                    value={respRate}
                    onChange={(e) => setRespRate(e.target.value)}
                    className="w-full p-2 bg-[#0b1120] border border-slate-700 rounded text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Presenting Complaints *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Type symptoms..."
                    value={complaints}
                    onChange={(e) => setComplaints(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    History of Present Illness
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Onset, duration..."
                    value={historyOfPresentIllness}
                    onChange={(e) => setHistoryOfPresentIllness(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Clinical Diagnosis (Roga Nidan) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="e.g. Katishoola / Gridhrasi"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full p-2.5 bg-[#070b14] border border-slate-700 rounded-lg text-white font-bold"
                  />
                </div>
              </div>

              <div className="space-y-3 bg-[#070b14] p-3.5 rounded-lg border border-slate-800">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-emerald-400 uppercase tracking-wider text-xs">
                    Rx - Prescribed Medicines
                  </label>
                  <button
                    type="button"
                    onClick={handleAddRxLine}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1 rounded text-xs"
                  >
                    + Add Medicine Line
                  </button>
                </div>

                {prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#0b1120] p-2 rounded-lg border border-slate-800"
                  >
                    <div className="md:col-span-3">
                      <input
                        type="text"
                        placeholder="Medicine Name"
                        value={rx.medicineName}
                        onChange={(e) => handleRxChange(rx.id, 'medicineName', e.target.value)}
                        className="w-full p-2 bg-[#070b14] border border-slate-700 rounded text-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="text"
                        placeholder="Dosage (1-0-1)"
                        value={rx.dosage}
                        onChange={(e) => handleRxChange(rx.id, 'dosage', e.target.value)}
                        className="w-full p-2 bg-[#070b14] border border-slate-700 rounded text-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="text"
                        placeholder="Timing"
                        value={rx.timing}
                        onChange={(e) => handleRxChange(rx.id, 'timing', e.target.value)}
                        className="w-full p-2 bg-[#070b14] border border-slate-700 rounded text-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="text"
                        placeholder="Days"
                        value={rx.durationDays}
                        onChange={(e) => handleRxChange(rx.id, 'durationDays', e.target.value)}
                        className="w-full p-2 bg-[#070b14] border border-slate-700 rounded text-white font-mono"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="text"
                        placeholder="Anupana"
                        value={rx.anupana}
                        onChange={(e) => handleRxChange(rx.id, 'anupana', e.target.value)}
                        className="w-full p-2 bg-[#070b14] border border-slate-700 rounded text-white"
                      />
                    </div>
                    <div className="md:col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRxLine(rx.id)}
                        className="text-rose-400 hover:text-rose-200 font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowConsultModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold uppercase shadow"
                >
                  Save &amp; Issue Prescription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IPD Admission Modal */}
      {showAdmitModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h2 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Admit Patient to IPD Ward — {patient?.fullName}
              </h2>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  Select Available Room / Bed (Master Sync) *
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#070b14] border border-slate-700 rounded-lg text-white font-bold"
                >
                  {availableRooms.length === 0 ? (
                    <option value="">No rooms found in master</option>
                  ) : (
                    availableRooms.map((room) => {
                      const capacity = Math.max(1, Number(room.bedCapacity) || 1);
                      const occupied = Math.max(0, Number(room.occupiedBeds) || 0);
                      const isFull = occupied >= capacity;
                      return (
                        <option key={room.id} value={room.id} disabled={isFull}>
                          Room {room.roomNumber} - {room.roomType} ({room.category || room.roomType})
                          [{occupied}/{capacity} Beds] {isFull ? ' - [FULL]' : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAdmitModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmIPDAdmission}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-bold uppercase shadow"
                >
                  Confirm Admission &amp; Sync Bed
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}