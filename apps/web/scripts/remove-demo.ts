/**
 * Deletes the demo hospital from a database that is going live. Shows what it holds and asks first.
 *   tsx scripts/remove-demo.ts
 */
import { createInterface } from 'node:readline/promises';
import { prisma } from '../lib/server/db';

const DEMO_ID = 'amora-main';

async function main() {
  const demo = await prisma.hospital.findUnique({
    where: { id: DEMO_ID },
    include: { _count: { select: { staff: true, patients: true, appointments: true, invoices: true } } },
  });
  if (!demo) return console.log('There is no demo hospital in this database.');
  if ((await prisma.hospital.count()) === 1) {
    throw new Error('It is the only hospital here. Create your real one first: npm run create-hospital -- "Hospital name" "City"');
  }
  const { staff, patients, appointments, invoices } = demo._count;
  console.log(`\nDatabase: ${new URL(process.env.DATABASE_URL!).hostname}\nDemo hospital: ${demo.name}\nIt holds ${staff} staff, ${patients} patients, ${appointments} appointments and ${invoices} invoices.`);
  console.log('\nEverything in it is deleted for good. Make a backup first if any of it is real.');
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await ask.question('Type DELETE to go on: ');
  ask.close();
  if (answer !== 'DELETE') return console.log('Nothing was deleted.');
  await prisma.hospital.delete({ where: { id: DEMO_ID } });
  console.log('The demo hospital is gone.');
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
