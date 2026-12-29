/**
 * Vercel runs this instead of `build`. For the live site it first brings the database's tables up to date;
 * if that fails, the old version stays online. Previews never touch the database.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const run = (name, file, ...args) =>
  execFileSync(process.execPath, [join(dirname(require.resolve(`${name}/package.json`)), file), ...args], { stdio: 'inherit' });

if (process.env.VERCEL_ENV === 'production') {
  const missing = ['DATABASE_URL', 'SESSION_SECRET'].filter((setting) => !process.env[setting]);
  if (missing.length > 0) {
    console.error(`Add ${missing.join(' and ')} in Vercel under Settings > Environment Variables, for Production.`);
    process.exit(1);
  }
  run('prisma', 'build/index.js', 'migrate', 'deploy');
}
run('next', 'dist/bin/next', 'build');
