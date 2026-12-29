import { NextResponse } from 'next/server';
import { addHospital, findHospital, hospitalInput, listHospitals } from '@/features/hospitals/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { prisma } from '@/lib/server/db';
import { publicRoute, writeRoute } from '@/lib/server/route';
import { throttle } from '@/lib/server/throttle';

export const dynamic = 'force-dynamic';

export const GET = publicRoute(async (request) => {
  const code = request.nextUrl.searchParams.get('code');
  if (code) {
    const forgive = await throttle(request, 'hospital-code', 20);
    const found = await findHospital(prisma, code);
    if (found.length > 0) await forgive();
    return NextResponse.json(found);
  }
  return NextResponse.json(process.env.NODE_ENV === 'production' ? [] : await listHospitals(prisma));
});
export const POST = writeRoute(hospitalInput, ({ db }, input) => addHospital(db, input), isPhysicianOrAdmin);
