'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getActiveHospitalId } from '@/services/tenantStorage';
import { can } from './logic';
import { sessionStore } from './store';
import type { Area, SessionUser } from './types';

export interface Session {
  user: SessionUser;
  hospitalId: string;
}

/**
 * The signed-in user, or null while checking. Sends signed-out users to the login page, and users
 * who may not view `area` to the dashboard. Checks again when the hospital changes.
 */
export function useSession(area?: Area): Session | null {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      const hospitalId = getActiveHospitalId();
      const user = await sessionStore.get().catch((error) => {
        console.error('Session check failed:', error);
        return null;
      });
      if (!active || hospitalId !== getActiveHospitalId()) return;
      if (user && (!area || can(user, area, 'view'))) {
        setSession({ user, hospitalId });
      } else {
        setSession(null);
        router.replace(user ? '/' : '/login');
      }
    };
    void check();
    window.addEventListener('tenantChanged', check);
    return () => {
      active = false;
      window.removeEventListener('tenantChanged', check);
    };
  }, [area, router]);

  return session;
}
