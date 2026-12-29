'use client';

import React from 'react';
import { useFacility } from '@/features/settings/useFacility';

interface InvoiceProps {
  data: {
    invoiceNumber: string;
    date: string;
    patientName: string;
    uhid: string;
    phone: string;
    items: Array<{
      description: string;
      amount: number;
    }>;
    totalAmount: number;
    paymentStatus: string;
    paymentMode?: string;
  };
}

export default function InvoicePrint({ data }: InvoiceProps) {
  const facility = useFacility();
  const clinicName = facility?.hospitalName ?? '';
  const clinicAddress = facility?.address || 'Facility Address Configured in Settings';
  const regOrGst = facility?.gstin || facility?.registrationNo || 'GSTIN / Reg No: Facility Master';
  const footerNote = `Thank you for choosing ${clinicName || 'our healthcare facility'}!`;

  const safeItems = Array.isArray(data.items) ? data.items : [];
  const safeTotal = Number.isFinite(Number(data.totalAmount)) ? Number(data.totalAmount) : 0;

  return (
    <div className="p-8 print:p-0 bg-white text-slate-900 max-w-2xl mx-auto border border-slate-300 print:border-0 rounded-lg print:rounded-none shadow-sm print:shadow-none font-sans">
      {/* Header */}
      <div className="border-b-2 border-emerald-700 pb-4 mb-6 flex justify-between items-start gap-4">
        <div>
          <h1 className="text-xl font-bold text-emerald-800 uppercase">{clinicName}</h1>
          <p className="text-xs text-slate-600">{clinicAddress}</p>
          <p className="text-xs text-slate-500">{regOrGst}</p>
        </div>
        <div className="text-right shrink-0">
          <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded uppercase mb-1">
            TAX INVOICE / RECEIPT
          </span>
          <p className="text-xs font-mono text-slate-600">
            Inv #: <span className="font-bold">{data.invoiceNumber}</span>
          </p>
          <p className="text-xs font-mono text-slate-600">Date: {data.date}</p>
        </div>
      </div>

      {/* Bill To */}
      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6 grid grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-slate-500 font-semibold block uppercase">Billed To:</span>
          <p className="font-bold text-sm text-slate-800">{data.patientName}</p>
          <p className="text-slate-600">Phone: {data.phone || 'N/A'}</p>
        </div>
        <div className="text-right">
          <span className="text-slate-500 font-semibold block uppercase">Patient UHID:</span>
          <p className="font-mono text-sm font-bold text-emerald-700">{data.uhid}</p>
          <p className="text-slate-600">
            Status:{' '}
            <span className="font-bold uppercase text-emerald-800">{data.paymentStatus}</span>
          </p>
        </div>
      </div>

      {/* Itemized Line Items Table */}
      <table className="w-full text-left text-xs border border-slate-200 mb-6">
        <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
          <tr>
            <th className="p-3">#</th>
            <th className="p-3">Particulars / Service Description</th>
            <th className="p-3 text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-slate-800">
          {safeItems.map((item, idx) => {
            const lineAmount = Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0;
            return (
              <tr key={`${data.invoiceNumber}-${idx}-${item.description}`}>
                <td className="p-3 font-mono">{idx + 1}</td>
                <td className="p-3 font-medium">{item.description}</td>
                <td className="p-3 text-right font-mono font-bold">
                  ₹{lineAmount.toLocaleString('en-IN')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Total Section */}
      <div className="flex justify-between items-center border-t-2 border-slate-800 pt-4 mb-8 gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Payment Mode:{' '}
            <span className="font-semibold text-slate-800">
              {data.paymentMode || 'UPI / Cash'}
            </span>
          </p>
          <p className="text-[10px] text-slate-400">{footerNote}</p>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-500 uppercase font-semibold">Total Paid Amount</span>
          <p className="text-2xl font-extrabold text-emerald-800 font-mono">
            ₹{safeTotal.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Footer / Seal */}
      <div className="mt-10 flex justify-between items-end pt-4 border-t border-slate-200">
        <p className="text-[10px] text-slate-400">
          Computer Generated Receipt | Valid without Seal
        </p>
        <div className="text-center w-40 border-t border-slate-400 pt-1">
          <p className="text-xs font-semibold text-slate-700">Authorized Signatory</p>
        </div>
      </div>
    </div>
  );
}