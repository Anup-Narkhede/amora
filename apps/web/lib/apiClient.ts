import { AppError } from './errors';

export const SIGNED_OUT = 'signedOut';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const pendingCreates = new Map<string, Promise<unknown>>();

/**
 * Calls the app's API. Problems arrive as an `AppError` with a message fit to show the user.
 * Repeating the same POST while the first is still running, as a double-click does, saves only once.
 */
export function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (method !== 'POST') return send<T>(method, path, body);
  const key = `${path} ${JSON.stringify(body)}`;
  const pending = pendingCreates.get(key) as Promise<T> | undefined;
  if (pending) return pending;
  const created = send<T>(method, path, body).finally(() => pendingCreates.delete(key));
  pendingCreates.set(key, created);
  return created;
}

async function send<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AppError("Can't reach the server. Check your connection and try again.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
    const { error, ...more } = data ?? {};
    throw new AppError(error ?? 'Something went wrong on the server. Please try again.', response.status, more);
  }
  return data as T;
}
