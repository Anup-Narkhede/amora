import { prisma } from '../lib/server/db';
import { createDemoHospital } from '../lib/server/seed';

/** Adds the demo hospital to an empty database. Does nothing once there is one. */
async function main() {
  if ((await prisma.hospital.count()) > 0) return;
  await createDemoHospital(prisma, 'amora-main');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
