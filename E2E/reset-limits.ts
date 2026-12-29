import { prisma } from '@/lib/server/db';

/** Every browser test signs in from this computer, so wrong PINs from earlier runs must not add up. */
export default async function resetLimits() {
  // Only this computer's: the API tests use made-up addresses, and may be running at the same time.
  await prisma.throttle.deleteMany({ where: { OR: [{ key: { endsWith: '::1' } }, { key: { endsWith: '127.0.0.1' } }] } });
  await prisma.$disconnect();
}
