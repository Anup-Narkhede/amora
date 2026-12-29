/**
 * Runs PostgreSQL for local development, with no separate install.
 *   start  start it if needed, update the tables, add demo data to an empty database, and back up once a day
 *   test   prepare the separate database for tests, always on this computer
 *   sample add a separate hospital with two years of made-up invoices, to try the reports
 *   stop   stop it
 *   reset  delete all local data, then start again
 * If DATABASE_URL points to another server, the app uses that one, and it's never started, stopped or reset here.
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
const setting = (name) => readFileSync(ENV_FILE, 'utf8').match(new RegExp(`^${name}\\s*=\\s*"?([^"\\r\\n]+)`, 'm'))?.[1];
const isIncluded = ({ hostname, port }) => ['localhost', '127.0.0.1'].includes(hostname) && Number(port) >= FIRST_PORT && Number(port) <= LAST_PORT;
if (!setting('DATABASE_URL')) throw new Error('DATABASE_URL is missing from apps/web/.env');
/** The database the app uses. */
const url = new URL(setting('DATABASE_URL'));
const isBundled = isIncluded(url);
/** The one for tests, always on this computer. */
const testUrl = new URL(setting('TEST_DATABASE_URL') ?? url);
if (!testUrl.pathname.endsWith('_test')) testUrl.pathname += '_test';
/** The included server, for the app, the tests or both. */
const local = isBundled ? url : testUrl;

const isRunning = () => isOpen(Number(local.port || 5432), local.hostname);

async function binaries() {
  const platform = process.platform === 'win32' ? 'windows' : process.platform;
  return import(`@embedded-postgres/${platform}-${process.arch}`);
}

async function startServer() {
  if (!isIncluded(local)) throw new Error('This needs a database on this computer. Set TEST_DATABASE_URL in apps/web/.env.');
  if (await isRunning()) {
    if (existsSync(`${DATA}/postmaster.pid`)) return;
    throw new Error(`Another program is using port ${local.port}. Close it, or change the port in DATABASE_URL in apps/web/.env to a free one up to ${LAST_PORT}.`);
  }
  const { initdb, pg_ctl } = await binaries();
  if (!existsSync(`${DATA}/PG_VERSION`)) {
    mkdirSync(HOME, { recursive: true });
    const passwordFile = `${HOME}password`;
    writeFileSync(passwordFile, decodeURIComponent(local.password), { mode: 0o600 });
    try {
      execFileSync(
        initdb,
        ['-D', DATA, '-U', decodeURIComponent(local.username), `--pwfile=${passwordFile}`,
          '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'],
        { stdio: ['ignore', 'ignore', 'inherit'] }
      );
    } finally {
      rmSync(passwordFile, { force: true });
    }
  }
  execFileSync(
    pg_ctl,
    ['start', '-w', '-D', DATA, '-l', `${HOME}server.log`, '-o', `-p ${local.port} -c listen_addresses=localhost`],
    { stdio: 'ignore' }
  );
}

async function stopServer() {
  if (!existsSync(`${DATA}/postmaster.pid`)) return;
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

// Keep the generated client in step with the tables.
const generate = () => run('prisma/build/index.js', ['generate'], url.href);

async function start() {
  if (isBundled) await startServer();
  generate();
  migrate(url.href);
  if (isBundled) migrate(testUrl.href);
  run('tsx/dist/cli.mjs', ['prisma/seed.ts'], url.href);
  run('tsx/dist/cli.mjs', ['--env-file=.env', 'scripts/backup.ts', 'daily'], url.href);
  console.log(`Database ready at ${url.host}`);
}

async function prepareTests() {
  await startServer();
  generate();
  migrate(testUrl.href);
  console.log(`Test database ready at ${testUrl.host}`);
}

const command = process.argv[2];
if (command === 'start') {
  await start();
} else if (command === 'test') {
  await prepareTests();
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
  console.error('Usage: node scripts/db.mjs start | test | sample | stop | reset');
  process.exit(1);
}
