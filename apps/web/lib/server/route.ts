import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import type { SessionUser } from '@/features/session/types';
import { AppError } from '@/lib/errors';
import { audit, describeRequest, patientOf, patientOfRecord, routePattern } from './audit';
import { prisma, type Db } from './db';
import { readSession } from './session';

export interface Context {
  db: Db;
  hospitalId: string;
  user: SessionUser;
  params: Record<string, string>;
  query: URLSearchParams;
}

/** Next.js gives no params to a route without an ID in its address. */
type RouteArgs = { params: Promise<Record<string, string> | undefined> };

function toResponse(error: unknown): NextResponse {
  const reply = (message: string, status: number) => NextResponse.json({ error: message }, { status });
  if (error instanceof AppError) return NextResponse.json({ error: error.message, ...error.data }, { status: error.status });
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    return reply(`Invalid ${issue.path.join('.') || 'request'}: ${issue.message}`, 400);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return reply('This record already exists.', 409);
    if (error.code === 'P2025') return reply('This record no longer exists. Please refresh the page.', 404);
  }
  // The user can read out the reference, and it finds the full error in the server's log.
  const reference = randomBytes(4).toString('hex');
  console.error(`[${reference}]`, error);
  return reply(`Something went wrong on the server. Please try again. Reference: ${reference}`, 500);
}

const MAX_BODY_BYTES = 1_000_000;

/** Refuses changes sent from another website, which would carry the user's cookie with them. */
function checkOrigin(request: NextRequest): void {
  if (request.method === 'GET') return;
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const isForeign = origin ? !URL.canParse(origin) || new URL(origin).host !== host : request.headers.get('sec-fetch-site') === 'cross-site';
  if (isForeign) throw new AppError('This request came from another website.', 403);
}

/** Turns errors into JSON answers. For routes that work without signing in. */
export function publicRoute(run: (request: NextRequest, params: Record<string, string>) => Promise<NextResponse>) {
  return async (request: NextRequest, args: RouteArgs) => {
    try {
      checkOrigin(request);
      return await run(request, (await args.params) ?? {});
    } catch (error) {
      return toResponse(error);
    }
  };
}

export async function readBody(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new AppError('That is too much to send at once.', 413);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new AppError('The request is not valid JSON.');
  }
}

type Allow = (user: SessionUser) => boolean;

async function authorize(request: NextRequest, params: Record<string, string>, allow?: Allow) {
  const session = await readSession(request);
  if (!session) throw new AppError('Please sign in to continue.', 401);
  if (session.mustChangePin) throw new AppError('Choose your own PIN first.', 403);
  const pattern = routePattern(request, params);
  if (allow && !allow(session.user)) {
    await audit(prisma, request, {
      hospitalId: session.hospitalId,
      kind: 'DENIED',
      summary: describeRequest(request.method, pattern),
      user: session.user,
      patientId: patientOf(pattern, params),
    });
    throw new AppError('Your role does not have access to do this.', 403);
  }
  return { ...session, pattern };
}

/** Reads that show one patient's details, and what the audit log calls them. */
const LOGGED_VIEWS: [pattern: RegExp, summary: string][] = [
  [/^\/patients\/\{id\}/, 'Viewed the patient record'],
  [/^\/claims\/\{id\}$/, 'Viewed the insurance claim'],
];

/** A signed-in read. `allow` limits it to certain users. Opening a patient's details is recorded. */
export function readRoute(run: (context: Context) => Promise<unknown>, allow?: Allow) {
  return publicRoute(async (request, params) => {
    const { hospitalId, user, pattern } = await authorize(request, params, allow);
    const query = request.nextUrl.searchParams;
    const result = (await run({ db: prisma, hospitalId, user, params, query })) ?? null;
    const view = LOGGED_VIEWS.find(([logged]) => logged.test(pattern));
    if (view) {
      const patientId = patientOf(pattern, params, undefined, result);
      await audit(prisma, request, { hospitalId, kind: 'VIEW', summary: view[1], user, patientId, recordId: params.id });
    }
    return NextResponse.json(result);
  });
}

/**
 * A signed-in change. It is saved completely or not at all, together with its audit entry. A hospital's
 * changes run one at a time, so two people can't take the same bed or invoice number.
 */
export function writeRoute<Input>(
  schema: ZodType<Input>,
  run: (context: Context, input: Input) => Promise<unknown>,
  allow?: Allow
) {
  return publicRoute(async (request, params) => {
    const { hospitalId, user, license, pattern } = await authorize(request, params, allow);
    // An expired license can still be replaced.
    if (!license.isValid && pattern !== '/license') {
      throw new AppError(`Unable to save: ${license.statusMessage} The system is in read-only mode.`, 403);
    }
    const input = schema.parse(await readBody(request));
    const query = request.nextUrl.searchParams;
    const result = await prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT id FROM "Hospital" WHERE id = ${hospitalId} FOR UPDATE`;
      const owner = await patientOfRecord(db, pattern, params.id);
      const outcome = await run({ db, hospitalId, user, params, query }, input);
      const patientIds = (input as { patientIds?: string[] } | undefined)?.patientIds;
      // A change for several patients is recorded under each of them.
      for (const patientId of patientIds ? new Set(patientIds) : [patientOf(pattern, params, input, outcome) ?? owner]) {
        await audit(db, request, {
          hospitalId,
          kind: 'CHANGE',
          summary: describeRequest(request.method, pattern),
          user,
          patientId,
          recordId: params.id ?? (outcome as { id?: string } | undefined)?.id,
          details: input,
        });
      }
      return outcome;
    });
    return NextResponse.json(result ?? null);
  });
}
