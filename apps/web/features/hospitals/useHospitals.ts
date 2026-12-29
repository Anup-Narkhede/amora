'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@/lib/hooks';
import { hospitalStore, knownHospitals } from './store';
import type { HospitalProfile } from './types';

/** Hospitals that can be chosen on this device. */
export function useHospitals(): { hospitals: HospitalProfile[]; loading: boolean; error: string } {
  const { data: listed, loading, error } = useQuery(['hospitals'], hospitalStore.list, []);
  const known = useSyncExternalStore(knownHospitals.subscribe, knownHospitals.getText, () => '[]');
  const hospitals = useMemo(() => {
    const extra = knownHospitals.parse(known).filter((hospital) => !listed.some((item) => item.id === hospital.id));
    return [...listed, ...extra];
  }, [listed, known]);
  return { hospitals, loading, error };
}
