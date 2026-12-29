import { Prisma, type PrismaClient } from '@prisma/client';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

/** Every table, parents before children, so they can be put back in this order. */
export const BACKUP_TABLES = [
  'Hospital', 'Staff', 'Insurer', 'Patient', 'InsurancePolicy', 'Room', 'Admission', 'Consultation', 'Vitals', 'MealTime', 'Dish', 'DietPlan', 'PatientDiet', 'SoapNote',
  'Treatment', 'TherapyRoom', 'InventoryItem', 'Appointment', 'Prescription', 'PanchakarmaProtocol', 'Invoice', 'InvoiceItem', 'Therapy', 'Diet', 'Claim',
  'ClaimEvent', 'ClaimPayment', 'AuditEntry',
] as const;
/** Left out: only counts recent sign-in attempts. */
export const SKIPPED_TABLES = ['Throttle'];

type Row = Record<string, unknown>;
export interface Backup {
  madeAt: string;
  tables: Record<string, Row[]>;
}
interface Delegate {
  findMany(args: { orderBy: Record<string, 'asc'> }): Promise<Row[]>;
  createMany(args: { data: Row[] }): Promise<unknown>;
  count(): Promise<number>;
}

const MARK = Buffer.from('HMSB1');
const BATCH = 500;

const modelOf = (table: string) => Prisma.dmmf.datamodel.models.find((model) => model.name === table)!;
const tableOf = (db: unknown, table: string) => (db as Record<string, Delegate>)[table[0].toLowerCase() + table.slice(1)];

/** Reads everything as it was at one moment, even while people keep working. */
export async function readEverything(prisma: PrismaClient): Promise<Backup> {
  return prisma.$transaction(
    async (db) => {
      const tables: Backup['tables'] = {};
      for (const table of BACKUP_TABLES) {
        const id = modelOf(table).fields.find((field) => field.isId)!.name;
        tables[table] = await tableOf(db, table).findMany({ orderBy: { [id]: 'asc' } });
      }
      // As plain JSON: exact decimals and dates become text.
      return JSON.parse(JSON.stringify({ madeAt: new Date().toISOString(), tables })) as Backup;
    },
    { isolationLevel: 'RepeatableRead', timeout: 10 * 60_000 }
  );
}

/** Puts a backup into an empty database, completely or not at all. */
export async function restoreEverything(prisma: PrismaClient, backup: Backup): Promise<void> {
  await prisma.$transaction(
    async (db) => {
      for (const table of BACKUP_TABLES) {
        if ((await tableOf(db, table).count()) > 0) throw new Error(`The database is not empty: ${table} has records. Restore into a new database.`);
      }
      for (const table of BACKUP_TABLES) {
        const jsonFields = modelOf(table).fields.filter((field) => field.type === 'Json').map((field) => field.name);
        const rows = (backup.tables[table] ?? []).map((row) => {
          const copy = { ...row };
          for (const name of jsonFields) if (copy[name] === null) copy[name] = Prisma.DbNull;
          return copy;
        });
        for (let start = 0; start < rows.length; start += BATCH) {
          await tableOf(db, table).createMany({ data: rows.slice(start, start + BATCH) });
        }
      }
    },
    { timeout: 30 * 60_000 }
  );
}

function toKey(key: string | undefined): Buffer {
  if (!key || !/^[0-9a-f]{64}$/i.test(key)) throw new Error('BACKUP_KEY must be 64 characters of 0-9 and a-f. Make one with: openssl rand -hex 32');
  return Buffer.from(key, 'hex');
}

/** Compressed, then encrypted with AES-256-GCM, which also reveals any later change to the file. */
export function encryptBackup(backup: Backup, key: string | undefined): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', toKey(key), iv);
  const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(backup))), cipher.final()]);
  return Buffer.concat([MARK, iv, cipher.getAuthTag(), body]);
}

export function decryptBackup(file: Buffer, key: string | undefined): Backup {
  if (!file.subarray(0, MARK.length).equals(MARK)) throw new Error('This is not a backup file of this app.');
  const [iv, tag, body] = [file.subarray(5, 17), file.subarray(17, 33), file.subarray(33)];
  const decipher = createDecipheriv('aes-256-gcm', toKey(key), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  try {
    return JSON.parse(gunzipSync(Buffer.concat([decipher.update(body), decipher.final()])).toString());
  } catch {
    throw new Error('The backup cannot be opened. The BACKUP_KEY is wrong, or the file is damaged.');
  }
}
