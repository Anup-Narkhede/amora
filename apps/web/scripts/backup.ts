/**
 * Encrypted backups of the whole database.
 *   tsx scripts/backup.ts create            save one, and delete those beyond the newest 30
 *   tsx scripts/backup.ts daily             the same, unless there is one from the last 24 hours
 *   tsx scripts/backup.ts check <file>      restore it into a temporary database and compare everything
 *   tsx scripts/backup.ts restore <file>    restore it into the empty database in DATABASE_URL
 * Needs DATABASE_URL and BACKUP_KEY. BACKUP_DIR sets the folder (default: backups).
 */
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { BACKUP_TABLES, decryptBackup, encryptBackup, readEverything, restoreEverything, type Backup } from '../lib/server/backup';

const KEEP = 30;
const folder = resolve(process.env.BACKUP_DIR ?? 'backups');
const key = process.env.BACKUP_KEY;

const files = () => (existsSync(folder) ? readdirSync(folder).filter((name) => /^hms-.*\.backup$/.test(name)).sort() : []);
const count = (backup: Backup) => BACKUP_TABLES.reduce((sum, table) => sum + backup.tables[table].length, 0);
const open = (file: string | undefined) => {
  if (!file) throw new Error('Say which backup file.');
  return decryptBackup(readFileSync(resolve(file)), key);
};

async function withDatabase<T>(url: string | undefined, run: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await run(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

async function create(): Promise<void> {
  const backup = await withDatabase(process.env.DATABASE_URL, readEverything);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, `hms-${backup.madeAt.replace(/[:.]/g, '-')}.backup`);
  // Under another name until complete, so a crash can't leave half a backup that looks whole.
  writeFileSync(`${file}.part`, encryptBackup(backup, key));
  if (count(decryptBackup(readFileSync(`${file}.part`), key)) !== count(backup)) throw new Error('The backup could not be read back.');
  renameSync(`${file}.part`, file);
  chmodSync(file, 0o600);
  for (const old of files().slice(0, -KEEP)) rmSync(join(folder, old));
  console.log(`Saved ${count(backup)} records to ${file}`);
}

async function check(file: string | undefined): Promise<void> {
  const backup = open(file);
  const url = new URL(process.env.RESTORE_TEST_URL ?? process.env.DATABASE_URL!);
  if (!process.env.RESTORE_TEST_URL) url.pathname += '_restore_check';
  const name = url.pathname.slice(1);
  const drop = () =>
    withDatabase(process.env.DATABASE_URL, (prisma) => prisma.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name.replaceAll('"', '')}" WITH (FORCE)`));
  if (!process.env.RESTORE_TEST_URL) await drop();
  try {
    const prismaCli = join(dirname(createRequire(import.meta.url).resolve('prisma/package.json')), 'build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: url.href }, stdio: ['ignore', 'ignore', 'inherit'] });
    const restored = await withDatabase(url.href, async (prisma) => {
      await restoreEverything(prisma, backup);
      return readEverything(prisma);
    });
    for (const table of BACKUP_TABLES) {
      if (JSON.stringify(restored.tables[table]) !== JSON.stringify(backup.tables[table])) throw new Error(`${table} came back different.`);
    }
    console.log(`Good backup: all ${count(backup)} records from ${backup.madeAt} were restored and match.`);
  } finally {
    if (!process.env.RESTORE_TEST_URL) await drop();
  }
}

async function main(): Promise<void> {
  const [command, file] = process.argv.slice(2);
  if (command === 'create') return create();
  if (command === 'daily') {
    const newest = files().at(-1);
    if (!newest || Date.now() - statSync(join(folder, newest)).mtimeMs > 24 * 60 * 60_000) await create();
    return;
  }
  if (command === 'check') return check(file);
  if (command === 'restore') {
    const backup = open(file);
    await withDatabase(process.env.DATABASE_URL, (prisma) => restoreEverything(prisma, backup));
    console.log(`Restored ${count(backup)} records from ${backup.madeAt}.`);
    return;
  }
  throw new Error('Usage: backup create | daily | check <file> | restore <file>');
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
