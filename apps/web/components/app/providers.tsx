'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { useEffect, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { SESSION_KEY } from '@/features/session/store';
import { SIGNED_OUT } from '@/lib/apiClient';
import { AppError } from '@/lib/errors';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Try again when the server can't be reached, but not when it has given an answer.
            retry: (failures, error) => failures < 2 && error instanceof AppError && error.status === 0,
          },
        },
      })
  );

  // The session ended on the server: check it again, which sends the user to the login page.
  useEffect(() => {
    const recheck = () => void client.invalidateQueries({ queryKey: SESSION_KEY });
    window.addEventListener(SIGNED_OUT, recheck);
    return () => window.removeEventListener(SIGNED_OUT, recheck);
  }, [client]);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
      <Toaster position="top-center" closeButton />
    </ThemeProvider>
  );
}
