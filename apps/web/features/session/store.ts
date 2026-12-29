import { request } from '@/lib/apiClient';
import type { Session } from './types';

export const SESSION_KEY = ['session'] as const;

export const sessionStore = {
  /** Null when signed out. */
  get: () => request<Session | null>('GET', 'session'),
  signIn: (input: { hospitalId: string; staffId: string; pin: string }) => request<null>('POST', 'session', input),
  changePin: (input: { current: string; next: string }) => request<null>('POST', 'session/pin', input),
  signOut: () => request<null>('DELETE', 'session'),
};
