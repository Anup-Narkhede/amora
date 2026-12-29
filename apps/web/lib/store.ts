import {
  getActiveHospitalId,
  isTenantWritable,
  readLegacyRaw,
  readTenantRaw,
  setTenantData,
} from '@/services/tenantStorage';
import { AppError } from './errors';

const MAIN_HOSPITAL = 'amora-main';

interface SourceOptions<T> {
  /** Saved for the main hospital the first time the data is needed. */
  seed?: T;
  /** Other per-hospital keys the data may have been saved under. */
  otherKeys?: string[];
  /** Keys from before data was kept per hospital. */
  legacyKeys?: readonly string[];
}

function parse(key: string, raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // Stop here: carrying on with an empty list would overwrite what's left of the data.
    throw new AppError(`The saved data "${key}" is damaged and can't be read.`);
  }
}

function write(key: string, value: unknown): void {
  if (!setTenantData(key, value)) {
    throw new AppError('Unable to save: storage is currently read-only (check the license status).');
  }
}

/** Older copies of the data, newest naming first. */
function readOlder({ otherKeys = [], legacyKeys = [] }: SourceOptions<unknown>): unknown[] {
  const isMain = getActiveHospitalId() === MAIN_HOSPITAL;
  const found: [string, string | null][] = [
    ...otherKeys.map((key): [string, string | null] => [key, readTenantRaw(key)]),
    ...(isMain ? legacyKeys.map((key): [string, string | null] => [key, readLegacyRaw(key)]) : []),
  ];
  return found.flatMap(([key, raw]) => (raw === null ? [] : [parse(key, raw)])).filter((value) => value !== null);
}

function read<T>(key: string, options: SourceOptions<T>): T | null {
  const raw = readTenantRaw(key);
  if (raw !== null) return parse(key, raw) as T | null;

  const isMain = getActiveHospitalId() === MAIN_HOSPITAL;
  const value = (readOlder(options)[0] ?? (isMain ? options.seed : undefined) ?? null) as T | null;
  // Saving now means later changes build on what the user has been shown.
  if (value !== null && isTenantWritable()) write(key, value);
  return value;
}

export interface Collection<T> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | null>;
  /** Adds to the top. Pass a function when the new item depends on the existing ones. */
  create(item: T | ((existing: T[]) => T)): Promise<T>;
  update(id: string, change: Partial<T> | ((item: T) => T)): Promise<T>;
  remove(id: string): Promise<void>;
  /** Changes several items in one save. */
  updateAll(change: (items: T[]) => T[]): Promise<T[]>;
}

interface CollectionOptions<T> extends SourceOptions<T[]> {
  normalize?: (raw: any, index: number, total: number) => T;
  matches?: (item: T, id: string) => boolean;
  /** Also list items that exist only under the older keys. */
  mergeOlder?: boolean;
}

/**
 * A list of records for the active hospital. Methods are async so an API can replace storage
 * without changing any caller. Each one reads and writes in a single step, so two calls can't
 * overwrite each other.
 */
export function createCollection<T extends { id: string }>(
  key: string,
  options: CollectionOptions<T> = {}
): Collection<T> {
  const matches = options.matches ?? ((item: T, id: string) => item.id === id);
  const normalizeAll = (value: unknown): T[] => {
    if (!Array.isArray(value)) throw new AppError(`The saved data "${key}" is damaged and can't be read.`);
    return options.normalize ? value.map((raw, i) => options.normalize!(raw, i, value.length)) : value;
  };

  const readAll = (): T[] => {
    const items = normalizeAll(read<unknown[]>(key, options) ?? []);
    if (!options.mergeOlder) return items;
    const known = new Set(items.map((item) => item.id));
    const older = readOlder(options).flatMap(normalizeAll).filter((item) => !known.has(item.id));
    return [...items, ...older];
  };

  return {
    list: async () => readAll(),
    get: async (id) => readAll().find((item) => matches(item, id)) ?? null,
    create: async (item) => {
      const existing = readAll();
      const created = typeof item === 'function' ? item(existing) : item;
      write(key, [created, ...existing]);
      return created;
    },
    update: async (id, change) => {
      const items = readAll();
      const current = items.find((item) => matches(item, id));
      if (!current) throw new AppError('This record no longer exists. Please refresh the page.');
      const updated = typeof change === 'function' ? change(current) : { ...current, ...change };
      write(key, items.map((item) => (item === current ? updated : item)));
      return updated;
    },
    remove: async (id) => {
      write(key, readAll().filter((item) => !matches(item, id)));
    },
    updateAll: async (change) => {
      const updated = change(readAll());
      write(key, updated);
      return updated;
    },
  };
}

export interface Document<T> {
  get(): Promise<T | null>;
  set(value: T): Promise<void>;
}

/** A single record for the active hospital, such as its settings. */
export function createDocument<T>(key: string, options: SourceOptions<T> = {}): Document<T> {
  return {
    get: async () => read<T>(key, options),
    set: async (value) => write(key, value),
  };
}
