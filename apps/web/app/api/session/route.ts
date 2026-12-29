import { NextResponse } from 'next/server';
import { checkSignIn, signInInput } from '@/features/session/server';
import { publicRoute } from '@/lib/server/route';
import { endSession, readSession, startSession } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export const GET = publicRoute(async (request) => NextResponse.json(await readSession(request)));

export const POST = publicRoute(async (request) => {
  const staffId = await checkSignIn(signInInput.parse(await request.json()));
  const response = NextResponse.json(null);
  startSession(response, staffId);
  return response;
});

export const DELETE = publicRoute(async () => {
  const response = NextResponse.json(null);
  endSession(response);
  return response;
});
