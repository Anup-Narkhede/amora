import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/db';
import { publicRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

/** For your hosting to check that the app and its database are working. */
export const GET = publicRoute(async () => {
  await prisma.$queryRaw`SELECT 1`;
  return NextResponse.json({ ok: true });
});
