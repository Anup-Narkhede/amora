import type { Metadata } from 'next';
import './globals.css';
import ChromeShell from '../components/ChromeShell';
import QueryProvider from '../components/QueryProvider';

export const metadata: Metadata = {
  title: 'Multi-Tenant HMS Portal',
  description: 'Hospital & Clinical Management System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-[#070b14] text-slate-100 min-h-screen flex flex-col font-sans antialiased">
        <QueryProvider>
          <ChromeShell>{children}</ChromeShell>
        </QueryProvider>
      </body>
    </html>
  );
}