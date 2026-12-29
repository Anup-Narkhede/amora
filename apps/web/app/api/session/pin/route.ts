import { NextResponse } from 'next/server';
import { pinChangeInput } from '@/features/session/input';
import { changeOwnPin } from '@/features/session/server';
import { AppError } from '@/lib/errors';
import { publicRoute, readBody } from '@/lib/server/route';
import { readSession, startSession } from '@/lib/server/session';

/** Works while someone must change their PIN, when every other route is closed to them. */
export const POST = publicRoute(async (request) => {
  const session = await readSession(request);
  if (!session) throw new AppError('Please sign in to continue.', 401);
  const input = pinChangeInput.parse(await readBody(request));
  const staff = await changeOwnPin(request, session.hospitalId, session.user, input);
  const response = NextResponse.json(null);
  startSession(response, staff);
  return response;
});
