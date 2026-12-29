/**
 * Sets up and runs the whole app: packages, database, demo data and the website. Safe to run again.
 * Use start-windows.bat, start-mac.command or start.sh, which look for Node.js first.
 *   --check   start it, confirm that it works, then stop it
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const WEB = fileURLToPath(new URL('../apps/web/', import.meta.url));
const isWindows = process.platform === 'win32';
const isCheck = process.argv.includes('--check');

const step = (text) => console.log(`\n> ${text}`);
function stop(text) {
  console.error(`\nCan't start: ${text}\n`);
  process.exit(1);
}

// ---- Can this computer run it?

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 12)) {
  stop(`this needs Node.js 20.12 or newer, and you have ${process.versions.node}. Install the LTS version from https://nodejs.org, then run this again.`);
}
const system = `${isWindows ? 'windows' : process.platform}-${process.arch}`;
if (!['darwin-arm64', 'darwin-x64', 'linux-x64', 'linux-arm64', 'windows-x64'].includes(system)) {
  stop(`there is no included database for ${system}.${isWindows ? ' Install the 64-bit (x64) version of Node.js from https://nodejs.org, then run this again.' : ''}`);
}
if (process.getuid?.() === 0) stop('PostgreSQL refuses to run as root. Run this as a normal user, without sudo.');

// ---- Packages. Reinstalled when they changed, or when the folder came from another computer.

const LOCK = `${ROOT}package-lock.json`;
const MARK = `${ROOT}node_modules/.hms-installed`;
const wanted = `${system} node${major} ${createHash('sha256').update(readFileSync(LOCK)).digest('hex')}`;
if (!existsSync(MARK) || readFileSync(MARK, 'utf8') !== wanted) {
  step('Installing packages. The first time takes a few minutes and needs the internet.');
  // Windows can only start npm through its shell.
  const { status } = spawnSync('npm', ['ci', '--include=dev', '--no-audit', '--no-fund'], { cwd: ROOT, stdio: 'inherit', shell: isWindows });
  if (status !== 0) stop('the packages could not be installed. Check your internet connection and the message above, then run this again.');
  writeFileSync(MARK, wanted);
}

// ---- Database

const database = (command) => spawnSync(process.execPath, [`${ROOT}scripts/db.mjs`, command], { cwd: ROOT, stdio: 'inherit' }).status === 0;
step('Starting the database');
if (!database('start')) stop('the database did not start. See the message above.');

// ---- Website

const isTaken = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, 'localhost');
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });
let port = 3000;
while (await isTaken(port)) port += 1;
const url = `http://localhost:${port}`;

step(`Starting the app at ${url}`);
const web = spawn(process.execPath, [`${ROOT}node_modules/next/dist/bin/next`, 'dev', '-p', String(port)], { cwd: WEB, stdio: 'inherit' });

let isStopping = false;
function finish(code) {
  if (isStopping) return;
  isStopping = true;
  web.kill();
  database('stop');
  process.exit(code);
}
web.on('exit', (code) => finish(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => finish(0));

function openBrowser() {
  const [command, args] = isWindows ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  // Without a desktop there is no browser to open. The address is shown anyway.
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

const isWorking = async (path) => fetch(url + path, { signal: AbortSignal.timeout(60_000) }).then((reply) => reply.ok, () => false);
const deadline = Date.now() + 180_000;
while (!(await isWorking('/api/health')) && Date.now() < deadline && !isStopping) await new Promise((resolve) => setTimeout(resolve, 1000));

if (isCheck) {
  const hospitals = await fetch(`${url}/api/hospitals`).then((reply) => reply.json(), () => []);
  const works = (await isWorking('/api/health')) && (await isWorking('/login')) && hospitals.length > 0;
  console.log(works ? '\nCheck passed: the app, database and demo data work.' : '\nCheck FAILED');
  finish(works ? 0 : 1);
} else if (!isStopping) {
  console.log(`
  ------------------------------------------------------------
   Ready. Open ${url}
   Choose any staff member and enter the demo PIN 1234.

   Keep this window open. To stop, press Ctrl+C here.
   Your data is kept for next time.
  ------------------------------------------------------------
`);
  openBrowser();
}
