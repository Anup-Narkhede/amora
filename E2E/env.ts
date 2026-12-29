import { readFileSync } from 'node:fs';

/**
 * Settings for tests: always a separate `_test` database on this computer, even when the app itself uses a
 * database elsewhere. Run tests from the project's root folder.
 */
export function testEnv(): { DATABASE_URL: string; SESSION_SECRET: string } {
  const file = readFileSync('apps/web/.env', 'utf8');
  const read = (name: string) => file.match(new RegExp(`^${name}\\s*=\\s*"?([^"\\r\\n]+)`, 'm'))?.[1];
  const url = new URL(read('TEST_DATABASE_URL') ?? read('DATABASE_URL')!);
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  // They add and delete records.
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('Tests only run on a local database. Set TEST_DATABASE_URL in apps/web/.env to one on this computer.');
  }
  return { DATABASE_URL: url.href, SESSION_SECRET: read('SESSION_SECRET')! };
}
