import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import type { SessionUser } from '@/features/session/types';
import { AppError } from '@/lib/errors';
import { prisma, type Db } from './db';
import { readSession } from './session';

export interface Context {
  db: Db;
  hospitalId: string;
  user: SessionUser;
  params: Record<string, string>;
  query: URLSearchParams;
}

type RouteArgs = { params?: Record<string, string> | Promise<Record<string, string>> };

function toResponse(error: unknown): NextResponse {
  const reply = (message: string, status: number) => NextResponse.json({ error: message }, { status });
  if (error instanceof AppError) return reply(error.message, error.status);
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    return reply(`Invalid ${issue.path.join('.') || 'request'}: ${issue.message}`, 400);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return reply('This record already exists.', 409);
    if (error.code === 'P2025') return reply('This record no longer exists. Please refresh the page.', 404);
  }
  console.error(error);
  return reply('Something went wrong on the server. Please try again.', 500);
}

/** Turns errors into JSON answers. For routes that work without signing in. */
export function publicRoute(run: (request: NextRequest, params: Record<string, string>) => Promise<NextResponse>) {
  return async (request: NextRequest, args: RouteArgs = {}) => {
    try {
      return await run(request, (await args.params) ?? {});
    } catch (error) {
      return toResponse(error);
    }
  };
}

type Allow = (user: SessionUser) => boolean;

async function authorize(request: NextRequest, allow?: Allow) {
  const session = await readSession(request);
  if (!session) throw new AppError('Please sign in to continue.', 401);
  if (allow && !allow(session.user)) throw new AppError('Your role does not have access to do this.', 403);
  return session;
}

/** A signed-in read. `allow` limits it to certain users. */
export function readRoute(run: (context: Context) => Promise<unknown>, allow?: Allow) {
  return publicRoute(async (request, params) => {
    const { hospitalId, user } = await authorize(request, allow);
    const query = request.nextUrl.searchParams;
    return NextResponse.json((await run({ db: prisma, hospitalId, user, params, query })) ?? null);
  });
}

/**
 * A signed-in change. It is saved completely or not at all, and a hospital's changes run one at a
 * time, so two people can't take the same bed or invoice number.
 */
export function writeRoute<Input>(
  schema: ZodType<Input>,
  run: (context: Context, input: Input) => Promise<unknown>,
  allow?: Allow
) {
  return publicRoute(async (request, params) => {
    const { hospitalId, user, license } = await authorize(request, allow);
    if (!license.isValid) {
      throw new AppError(`Unable to save: ${license.statusMessage} The system is in read-only mode.`, 403);
    }
    const text = await request.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      throw new AppError('The request is not valid JSON.');
    }
    const input = schema.parse(body);
    const query = request.nextUrl.searchParams;
    const result = await prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT id FROM "Hospital" WHERE id = ${hospitalId} FOR UPDATE`;
      return run({ db, hospitalId, user, params, query }, input);
    });
    return NextResponse.json(result ?? null);
  });
}
