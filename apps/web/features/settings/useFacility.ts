'use client';

import { useQuery } from '@/lib/hooks';
import { useCurrentSession } from '../session/useSession';
import type { Facility } from './logic';
import { settingsStore } from './store';

/** Name, address and other details of the signed-in hospital, or null when there is none. */
export function useFacility(): Facility | null {
  const hospitalId = useCurrentSession()?.hospitalId;
  return useQuery<Facility | null>(hospitalId ? [hospitalId, 'settings'] : null, settingsStore.get, null).data;
}
