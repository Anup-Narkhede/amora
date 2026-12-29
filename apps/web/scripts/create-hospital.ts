/**
 * Creates a hospital on a new, live system, and shows its code and first PIN once.
 *   tsx scripts/create-hospital.ts "Hospital name" "City"
 */
import { randomInt } from 'node:crypto';
import { addHospital } from '../features/hospitals/server';
import { pinProblem } from '../features/staff/logic';
import { prisma } from '../lib/server/db';

async function main() {
  const [name, city = ''] = process.argv.slice(2);
  if (!name) throw new Error('Usage: create-hospital "Hospital name" "City"');
  let pin: string;
  do pin = String(randomInt(10_000_000, 100_000_000));
  while (pinProblem(pin));
  const { id } = await prisma.$transaction((db) => addHospital(db, { name, city, phone: '', address: '', pin }));
  const { code } = await prisma.hospital.findUniqueOrThrow({ where: { id } });
  console.log(`Created ${name}.\n\n  Hospital code:  ${code}\n  First PIN:      ${pin}  (for "Hospital Facility Admin", changed at first sign-in)\n\nWrite these down now. The PIN can't be shown again.`);
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
