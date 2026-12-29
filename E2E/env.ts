import { readFileSync } from 'node:fs';

/** Settings for tests: the same server as development, but always the separate `_test` database.
 * Run tests from the project's root folder. */
export function testEnv(): { DATABASE_URL: string; SESSION_SECRET: string } {
  const file = readFileSync('apps/web/.env', 'utf8');
  const read = (name: string) => file.match(new RegExp(`^${name}\\s*=\\s*"?([^"\\r\\n]+)`, 'm'))![1];
  const url = new URL(read('DATABASE_URL'));
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return { DATABASE_URL: url.href, SESSION_SECRET: read('SESSION_SECRET') };
}
