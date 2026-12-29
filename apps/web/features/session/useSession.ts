'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { can } from './logic';
import { SESSION_KEY, sessionStore } from './store';
import type { Area, Session } from './types';

/** The current session without redirecting: undefined while checking, null when signed out. */
export function useCurrentSession(): Session | null | undefined {
  return useQuery({ queryKey: SESSION_KEY, queryFn: sessionStore.get }).data;
}

/**
 * The session, or null while checking. Sends signed-out users to the login page, and users who may
 * not view `area` to the dashboard.
 */
export function useSession(area?: Area): Session | null {
  const router = useRouter();
  const session = useCurrentSession();
  const allowed = Boolean(session && (!area || can(session.user, area, 'view')));

  useEffect(() => {
    if (session === null) router.replace('/login');
    else if (session && !allowed) router.replace('/');
  }, [session, allowed, router]);

  return session && allowed ? session : null;
}

/** Signs out and clears everything loaded for the previous user. */
export function useSignOut(): () => Promise<void> {
  const client = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    await sessionStore.signOut();
    client.clear();
    router.replace('/login');
  }, [client, router]);
}
