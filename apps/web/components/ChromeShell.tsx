'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';

export default function ChromeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const isSinglePatientChart = /^\/patients\/[^/]+\/?$/.test(pathname);

  return (
    <>
      {!isSinglePatientChart && (
        <div className="print:hidden">
          <Navbar />
        </div>
      )}
      <main className="flex-1 relative z-0">{children}</main>
    </>
  );
}