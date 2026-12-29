'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getActiveHospitalId } from '@/services/tenantStorage';
import { errorMessage } from './errors';
import type { Collection } from './store';

/** The active hospital, or null until the page has mounted. */
export function useActiveHospitalId(): string | null {
  const [hospitalId, setHospitalId] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => setHospitalId(getActiveHospitalId());
    sync();
    window.addEventListener('tenantChanged', sync);
    return () => window.removeEventListener('tenantChanged', sync);
  }, []);
  return hospitalId;
}

/**
 * Loads data and reloads it when `key` changes. Use the hospital ID (plus any filter) as the key, or
 * null to wait. Data loaded for another key is never returned.
 */
export function useQuery<T>(key: string | null, load: () => Promise<T>, initial: T) {
  const [result, setResult] = useState<{ key: string; data: T; error: string } | null>(null);
  const [empty] = useState(initial);
  const loadRef = useRef(load);
  loadRef.current = load;
  const latestRun = useRef(0);

  const reload = useCallback(async () => {
    if (key === null) return;
    const run = ++latestRun.current;
    let next: { key: string; data: T; error: string };
    try {
      next = { key, data: await loadRef.current(), error: '' };
    } catch (error) {
      next = { key, data: empty, error: errorMessage(error, 'Unable to load data for this facility.') };
    }
    if (run === latestRun.current) setResult(next);
  }, [key, empty]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const current = result?.key === key ? result : null;
  return { data: current?.data ?? empty, error: current?.error ?? '', loading: !current, reload };
}

export function useCollection<T>(key: string | null, collection: Collection<T>) {
  return useQuery<T[]>(key, collection.list, []);
}
