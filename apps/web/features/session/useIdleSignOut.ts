'use client';

import { useEffect } from 'react';
import { useSignOut } from './useSession';

const IDLE_MINUTES = 20;
const LAST_ACTIVE = 'hms_last_active';

/** Starts the clock. Called when someone signs in. */
export const markActive = () => localStorage.setItem(LAST_ACTIVE, String(Date.now()));

const isIdle = () => {
  const last = Number(localStorage.getItem(LAST_ACTIVE));
  return last > 0 && Date.now() - last > IDLE_MINUTES * 60_000;
};

/**
 * Signs out after 20 minutes without use, for computers shared on a ward. Using one tab keeps the
 * others signed in.
 */
export function useIdleSignOut(active: boolean) {
  const signOut = useSignOut();
  useEffect(() => {
    if (!active) return;
    let lastSaved = 0;
    const check = () => {
      if (isIdle()) void signOut();
    };
    const touch = () => {
      if (Date.now() - lastSaved < 10_000) return;
      // The first click after a long break must not bring the session back.
      if (isIdle()) return void signOut();
      lastSaved = Date.now();
      markActive();
    };
    touch();
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((name) => window.addEventListener(name, touch, { passive: true, capture: true }));
    // Checked on return too, because timers stop while a laptop sleeps.
    window.addEventListener('focus', check);
    const timer = setInterval(check, 30_000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
      window.removeEventListener('focus', check);
      clearInterval(timer);
    };
  }, [active, signOut]);
}
