'use client';

import React from 'react';
import { displayName } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { useFacility } from '@/features/settings/useFacility';

interface PrescriptionProps {
  data: {
    patientName: string;
    uhid: string;
    ageGender: string;
    date: string;
    prakriti?: string;
    diagnosis: string;
    medicines: Array<{
      name: string;
      dosage: string;
      timing: string;
      anupana: string;
      duration: string;
    }>;
    instructions?: string;
  };
}

export default function PrescriptionPrint({ data }: PrescriptionProps) {
  const facility = useFacility();
  const session = useSession();
  const clinicName = facility?.hospitalName ?? '';
  const tagline = facility?.tagline ?? '';
  const contactLine =
    [facility?.address, facility?.phone && `Contact: ${facility.phone}`].filter(Boolean).join(' | ') ||
    'Facility Contact Configured in Settings';
  const doctorName = displayName(session?.user ?? null, facility?.primaryPhysician || 'Attending Physician');
  const doctorCredentials = session?.user.credentials || 'Clinical Physician';
  const regLine = facility?.registrationNo || 'Reg. No: Facility Master';

  const safeMedicines = Array.isArray(data.medicines) ? data.medicines : [];

  return (
    <div className="p-8 print:p-0 bg-white text-slate-900 max-w-3xl mx-auto border border-slate-300 print:border-0 rounded-lg print:rounded-none shadow-sm print:shadow-none font-sans">
      {/* Clinic Header */}
      <div className="border-b-2 border-emerald-700 pb-4 mb-6 flex justify-between items-end gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-800 tracking-wide uppercase">
            {clinicName}
          </h1>
          <p className="text-xs text-slate-600 mt-1">{tagline}</p>
          <p className="text-xs text-slate-500">{contactLine}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-slate-800">{doctorName}</p>
          <p className="text-xs text-slate-600">{doctorCredentials}</p>
          <p className="text-xs text-slate-500 font-mono mt-1">Date: {data.date}</p>
        </div>
      </div>

      {/* Patient EHR Details Bar */}
      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 grid grid-cols-3 gap-4 mb-6 text-sm">
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase block">Patient Name</span>
          <span className="font-bold text-slate-800">{data.patientName}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase block">UHID</span>
          <span className="font-mono text-emerald-700 font-bold">{data.uhid}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase block">Age / Gender</span>
          <span className="text-slate-800">{data.ageGender}</span>
        </div>
        {data.prakriti && (
          <div className="col-span-3 border-t border-slate-200 pt-2 mt-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Prakriti Pariksha:{' '}
            </span>
            <span className="font-medium text-emerald-800">{data.prakriti}</span>
          </div>
        )}
      </div>

      {/* Clinical Diagnosis */}
      <div className="mb-6">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
          Clinical Diagnosis / Nidana
        </h2>
        <p className="text-sm font-semibold text-slate-800 bg-emerald-50/50 p-3 rounded border border-emerald-100">
          {data.diagnosis}
        </p>
      </div>

      {/* Rx / Formulations Table */}
      <div className="mb-6">
        <div className="flex items-center space-x-2 mb-2">
          <span className="text-xl font-bold text-emerald-800 font-serif">Rx</span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Formulations & Dosage
          </h2>
        </div>
        <table className="w-full text-left text-xs border border-slate-200">
          <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
            <tr>
              <th className="p-2.5">Medicine / Formulation</th>
              <th className="p-2.5">Dosage</th>
              <th className="p-2.5">Timing</th>
              <th className="p-2.5">Anupana (Vehicle)</th>
              <th className="p-2.5">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-800">
            {safeMedicines.map((m, idx) => (
              <tr key={`${data.uhid}-${idx}-${m.name}`}>
                <td className="p-2.5 font-bold text-slate-900">{m.name}</td>
                <td className="p-2.5 font-mono">{m.dosage}</td>
                <td className="p-2.5">{m.timing}</td>
                <td className="p-2.5 font-medium text-emerald-700">{m.anupana}</td>
                <td className="p-2.5">{m.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pathya & Apathya / Dietary Instructions */}
      {data.instructions && (
        <div className="mb-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
            Pathya / Lifestyle & Dietary Advice
          </h2>
          <p className="text-xs text-slate-700 bg-amber-50/60 p-3 rounded border border-amber-200/60 whitespace-pre-line">
            {data.instructions}
          </p>
        </div>
      )}

      {/* Signature Area */}
      <div className="mt-12 flex justify-end">
        <div className="text-center w-52 border-t border-slate-400 pt-2">
          <p className="text-xs font-bold text-slate-800">Physician&apos;s Signature</p>
          <p className="text-[10px] text-slate-500">
            {doctorName} ({regLine})
          </p>
        </div>
      </div>
    </div>
  );
}