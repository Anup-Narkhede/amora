'use client';

import { useQuery as useTanstackQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import type { Collection } from './collection';
import { errorMessage } from './errors';

/**
 * Loads and caches data. The key must name the data and include everything it depends on, starting
 * with the hospital ID. Pass null to wait. `reload` refreshes everything on screen, because one
 * change often affects several lists.
 */
export function useQuery<T>(key: readonly unknown[] | null, load: () => Promise<T>, initial: T) {
  const client = useQueryClient();
  const [empty] = useState(initial);
  const { data, error, isPending } = useTanstackQuery({
    queryKey: key ?? ['waiting'],
    queryFn: load,
    enabled: key !== null,
  });
  const reload = useCallback(() => client.invalidateQueries(), [client]);
  return {
    data: data ?? empty,
    error: error ? errorMessage(error, 'Unable to load data for this facility.') : '',
    loading: isPending,
    reload,
  };
}

export function useCollection<T>(
  hospitalId: string | null,
  collection: Pick<Collection<T, never, never>, 'path' | 'list'>
) {
  return useQuery<T[]>(hospitalId === null ? null : [hospitalId, collection.path], collection.list, []);
}
