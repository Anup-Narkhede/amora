import { NextResponse } from 'next/server';
import { signInInput } from '@/features/session/input';
import { signIn } from '@/features/session/server';
import { audit } from '@/lib/server/audit';
import { prisma } from '@/lib/server/db';
import { publicRoute, readBody } from '@/lib/server/route';
import { endSession, readSession, startSession } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export const GET = publicRoute(async (request) => NextResponse.json(await readSession(request)));

export const POST = publicRoute(async (request) => {
  const staff = await signIn(request, signInInput.parse(await readBody(request)));
  const response = NextResponse.json(null);
  startSession(response, staff);
  return response;
});

export const DELETE = publicRoute(async (request) => {
  const session = await readSession(request);
  if (session) {
    await audit(prisma, request, { hospitalId: session.hospitalId, kind: 'SIGN_OUT', summary: 'Signed out', user: session.user });
  }
  const response = NextResponse.json(null);
  endSession(response);
  return response;
});
