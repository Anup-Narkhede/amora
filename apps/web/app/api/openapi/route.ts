import { NextResponse } from 'next/server';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { AppError } from '@/lib/errors';
import { openApiDocument } from '@/lib/server/openapi/document';
import { publicRoute } from '@/lib/server/route';
import { readSession } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/** Open while developing. Once online, only doctors and administrators may see how the API works. */
export const GET = publicRoute(async (request) => {
  if (process.env.NODE_ENV === 'production') {
    const session = await readSession(request);
    if (!session) throw new AppError('Please sign in to see the API documentation.', 401);
    if (!isPhysicianOrAdmin(session.user)) throw new AppError('Only doctors and administrators can see the API documentation.', 403);
  }
  return NextResponse.json(openApiDocument());
});
