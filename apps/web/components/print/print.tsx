'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Facility } from '@/features/settings/logic';
import { useFacility } from '@/features/settings/useFacility';

/** `print(<Document />)` prints just that document. Render `printArea` anywhere on the page. */
export function usePrint() {
  const [content, setContent] = useState<ReactNode>(null);

  useEffect(() => {
    if (!content) return;
    const finish = () => setContent(null);
    window.addEventListener('afterprint', finish);
    const timer = setTimeout(() => window.print(), 100);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', finish);
    };
  }, [content]);

  return {
    print: (document: ReactNode) => setContent(document),
    printArea: content ? createPortal(<div data-print-area>{content}</div>, document.body) : null,
  };
}

/** The hospital's letterhead, with the document below it. */
export function PrintDocument({ title, children }: { title: string; children: ReactNode }) {
  const facility = useFacility();
  return (
    <article className="flex flex-col gap-4 bg-white text-[11pt] text-black">
      {facility && <Letterhead facility={facility} />}
      <h1 className="text-center text-[14pt] font-semibold">{title}</h1>
      {children}
    </article>
  );
}

function Letterhead({ facility }: { facility: Facility }) {
  const contact = [facility.address, facility.phone && `Phone: ${facility.phone}`, facility.email];
  const registration = [facility.registrationNo && `Reg. No: ${facility.registrationNo}`, facility.gstin && `GSTIN: ${facility.gstin}`];
  return (
    <header className="flex items-start gap-4 border-b-2 border-emerald-800 pb-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- stored as data, so there is nothing to optimise */}
      {facility.logoBase64 && <img src={facility.logoBase64} alt="" className="size-16 object-contain" />}
      <div>
        <p className="text-[16pt] leading-tight font-bold text-emerald-900">{facility.hospitalName}</p>
        <p>{facility.tagline}</p>
        <p className="text-[9pt] text-neutral-700">{contact.filter(Boolean).join(' | ')}</p>
        <p className="text-[9pt] text-neutral-700">{registration.filter(Boolean).join(' | ')}</p>
      </div>
    </header>
  );
}

/** Label and value pairs. Empty values are left out. */
export function PrintDetails({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 rounded border border-neutral-300 p-3">
      {items.filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="flex gap-2">
          <dt className="shrink-0 font-semibold">{label}:</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PrintTable({ headers, rows, total }: { headers: string[]; rows: ReactNode[][]; total?: [string, ReactNode] }) {
  const cell = 'border border-neutral-300 px-2 py-1.5 text-left align-top';
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>{headers.map((header) => <th key={header} className={`${cell} bg-neutral-100 font-semibold`}>{header}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="break-inside-avoid">
            {row.map((value, column) => <td key={column} className={cell}>{value}</td>)}
          </tr>
        ))}
      </tbody>
      {total && (
        <tfoot>
          <tr>
            <th colSpan={headers.length - 1} className={`${cell} text-right`}>{total[0]}</th>
            <td className={`${cell} font-bold`}>{total[1]}</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

export function PrintSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="font-semibold text-emerald-900">{title}</h2>
      {children}
    </section>
  );
}

export function PrintSignature({ name }: { name: string }) {
  return (
    <div className="mt-12 self-end text-center">
      <div className="w-56 border-t border-neutral-500 pt-1 font-semibold">{name}</div>
      <p className="text-[9pt]">Signature</p>
    </div>
  );
}
