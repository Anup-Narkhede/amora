import { request } from './apiClient';

export interface Collection<T, Input, Change> {
  /** The API path, which also names the data in the cache. */
  path: string;
  list(): Promise<T[]>;
  create(input: Input): Promise<T>;
  update(id: string, change: Change): Promise<T>;
  remove(id: string): Promise<void>;
}

/** A list of records behind /api/<path>. Which methods work depends on the routes that exist. */
export function apiCollection<T, Input = never, Change = never>(path: string): Collection<T, Input, Change> {
  const item = (id: string) => `${path}/${encodeURIComponent(id)}`;
  return {
    path,
    list: () => request('GET', path),
    create: (input) => request('POST', path, input),
    update: (id, change) => request('PATCH', item(id), change),
    remove: (id) => request('DELETE', item(id)),
  };
}
