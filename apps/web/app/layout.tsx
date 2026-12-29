import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import AppShell from '@/components/app/app-shell';
import Providers from '@/components/app/providers';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });

export const metadata: Metadata = {
  title: 'Hospital Management System',
  description: 'Patients, inpatient care, therapies, billing and stock in one place',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={geist.variable}>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
