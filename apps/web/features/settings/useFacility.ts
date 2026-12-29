'use client';

import { useEffect } from 'react';
import { useActiveHospitalId, useQuery } from '@/lib/hooks';
import type { Facility } from './logic';
import { loadFacility, SETTINGS_CHANGED } from './store';

/** Name, address and other display details of the active hospital, or null while loading. */
export function useFacility(): Facility | null {
  const { data, reload } = useQuery<Facility | null>(useActiveHospitalId(), loadFacility, null);
  useEffect(() => {
    window.addEventListener(SETTINGS_CHANGED, reload);
    return () => window.removeEventListener(SETTINGS_CHANGED, reload);
  }, [reload]);
  return data;
}
