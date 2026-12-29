import { NextResponse } from 'next/server';
import { listStaffLogins } from '@/features/staff/server';
import { prisma } from '@/lib/server/db';
import { publicRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = publicRoute(async (_request, { id }) => NextResponse.json(await listStaffLogins(prisma, id)));
