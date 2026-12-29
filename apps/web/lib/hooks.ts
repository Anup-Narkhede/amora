'use client';

import { useQuery as useTanstackQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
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

type Success<T> = string | ((result: T) => string);

/**
 * Makes changes, then refreshes the screen and shows `success`.
 * `run` shows a message when it fails; `save` throws instead, for forms that show it themselves.
 */
export function useAction() {
  const client = useQueryClient();
  const [pending, setPending] = useState(false);

  const save = useCallback(
    async <T>(action: () => Promise<T>, success?: Success<T>): Promise<T> => {
      const result = await action();
      await client.invalidateQueries();
      if (success) toast.success(typeof success === 'function' ? success(result) : success);
      return result;
    },
    [client]
  );

  const run = useCallback(
    async <T>(action: () => Promise<T>, success?: Success<T>): Promise<T | undefined> => {
      setPending(true);
      try {
        return await save(action, success);
      } catch (error) {
        toast.error(errorMessage(error));
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [save]
  );

  return { run, save, pending };
}

/** Values of a form, with `bind('name')` to connect each field. */
export function useForm<T extends object>(initial: T | (() => T)) {
  const [values, setValues] = useState(initial);
  const bind = <K extends keyof T>(name: K) => ({
    value: values[name],
    onChange: (value: T[K]) => setValues((previous) => ({ ...previous, [name]: value })),
  });
  return { values, setValues, bind };
}
