import { NextResponse } from 'next/server';
import { addHospital, hospitalInput, listHospitals } from '@/features/hospitals/server';
import { prisma } from '@/lib/server/db';
import { publicRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = publicRoute(async () => NextResponse.json(await listHospitals(prisma)));
export const POST = writeRoute(hospitalInput, ({ db }, input) => addHospital(db, input));
