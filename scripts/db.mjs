/**
 * Runs PostgreSQL for local development, with no separate install.
 *   start  start it if needed, update the tables, add demo data to an empty database, and back up once a day
 *   sample add a separate hospital with two years of made-up invoices, to try the reports
 *   stop   stop it
 *   reset  delete all local data, then start again
 * If DATABASE_URL points to another server, that server is used and never started, stopped or reset.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const WEB = path('../apps/web/');
const ENV_FILE = path('../apps/web/.env');
const HOME = path('../.postgres/');
const DATA = `${HOME}data`;
/** The included database uses the first free port from here. */
const FIRST_PORT = 5433;
const LAST_PORT = 5452;

const isOpen = (port, host = 'localhost') =>
  new Promise((resolve) => {
    const socket = connect(port, host);
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });

if (!existsSync(ENV_FILE)) {
  let port = FIRST_PORT;
  while (port < LAST_PORT && (await isOpen(port))) port += 1;
  const secret = () => randomBytes(24).toString('hex');
  writeFileSync(
    ENV_FILE,
    `DATABASE_URL="postgresql://hms:${secret()}@localhost:${port}/hms"\nSESSION_SECRET="${secret()}"\n`,
    { mode: 0o600 }
  );
  console.log('Created apps/web/.env');
}
if (!/^BACKUP_KEY=/m.test(readFileSync(ENV_FILE, 'utf8'))) {
  appendFileSync(ENV_FILE, `BACKUP_KEY="${randomBytes(32).toString('hex')}"\n`);
  console.log('Added BACKUP_KEY to apps/web/.env. Keep a copy somewhere safe: backups cannot be opened without it.');
}
const match = readFileSync(ENV_FILE, 'utf8').match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)/m);
if (!match) throw new Error('DATABASE_URL is missing from apps/web/.env');
const url = new URL(match[1]);
const isBundled = ['localhost', '127.0.0.1'].includes(url.hostname) && Number(url.port) >= FIRST_PORT && Number(url.port) <= LAST_PORT;

const isRunning = () => isOpen(Number(url.port || 5432), url.hostname);

async function binaries() {
  const platform = process.platform === 'win32' ? 'windows' : process.platform;
  return import(`@embedded-postgres/${platform}-${process.arch}`);
}

async function startServer() {
  if (await isRunning()) {
    if (!isBundled || existsSync(`${DATA}/postmaster.pid`)) return;
    throw new Error(`Another program is using port ${url.port}. Close it, or change the port in DATABASE_URL in apps/web/.env to a free one up to ${LAST_PORT}.`);
  }
  if (!isBundled) throw new Error(`No database is running at ${url.host}.`);
  const { initdb, pg_ctl } = await binaries();
  if (!existsSync(`${DATA}/PG_VERSION`)) {
    mkdirSync(HOME, { recursive: true });
    const passwordFile = `${HOME}password`;
    writeFileSync(passwordFile, decodeURIComponent(url.password), { mode: 0o600 });
    try {
      execFileSync(
        initdb,
        ['-D', DATA, '-U', decodeURIComponent(url.username), `--pwfile=${passwordFile}`,
          '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'],
        { stdio: ['ignore', 'ignore', 'inherit'] }
      );
    } finally {
      rmSync(passwordFile, { force: true });
    }
  }
  execFileSync(
    pg_ctl,
    ['start', '-w', '-D', DATA, '-l', `${HOME}server.log`, '-o', `-p ${url.port} -c listen_addresses=localhost`],
    { stdio: 'ignore' }
  );
}

async function stopServer() {
  if (!isBundled || !existsSync(`${DATA}/postmaster.pid`)) return;
  const { pg_ctl } = await binaries();
  execFileSync(pg_ctl, ['stop', '-w', '-m', 'fast', '-D', DATA], { stdio: 'ignore' });
}

function run(script, args, databaseUrl) {
  execFileSync(process.execPath, [path(`../node_modules/${script}`), ...args], {
    cwd: WEB,
    env: { ...process.env, DATABASE_URL: databaseUrl, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

const migrate = (databaseUrl) => run('prisma/build/index.js', ['migrate', 'deploy'], databaseUrl);

async function start() {
  await startServer();
  // Keep the generated client in step with the tables.
  run('prisma/build/index.js', ['generate'], url.href);
  const testUrl = new URL(url);
  testUrl.pathname += '_test';
  migrate(url.href);
  if (isBundled) migrate(testUrl.href);
  run('tsx/dist/cli.mjs', ['prisma/seed.ts'], url.href);
  if (isBundled) run('tsx/dist/cli.mjs', ['--env-file=.env', 'scripts/backup.ts', 'daily'], url.href);
  console.log(`Database ready at ${url.host}`);
}

const command = process.argv[2];
if (command === 'start') {
  await start();
} else if (command === 'sample') {
  await start();
  run('tsx/dist/cli.mjs', ['prisma/sample.ts'], url.href);
  console.log('Sign in to "Sample Hospital (made-up figures)" with PIN 1234 to see it.');
} else if (command === 'stop') {
  await stopServer();
  console.log('Database stopped');
} else if (command === 'reset') {
  if (!isBundled) throw new Error('Refusing to reset: DATABASE_URL is not the bundled local database.');
  await stopServer();
  rmSync(HOME, { recursive: true, force: true });
  await start();
} else {
  console.error('Usage: node scripts/db.mjs start | sample | stop | reset');
  process.exit(1);
}
