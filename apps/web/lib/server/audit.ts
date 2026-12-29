import type { AuditKind, Prisma } from '@prisma/client';
import type { NextRequest } from 'next/server';
import type { SessionUser } from '@/features/session/types';
import type { Db } from './db';
import { endpoints } from './openapi/endpoints';
import { clientIp } from './throttle';

const SECRET_FIELDS = ['pin', 'current', 'next', 'licenseKey'];
const MAX_DETAILS = 10_000;
/** Opening one chart makes several requests. They count as one view. */
const SAME_VIEW_MINUTES = 10;

export interface AuditInput {
  hospitalId: string;
  kind: AuditKind;
  summary: string;
  user?: Pick<SessionUser, 'id' | 'staffName'>;
  patientId?: string;
  recordId?: string;
  details?: unknown;
}

function withoutSecrets(details: unknown): Prisma.InputJsonValue | undefined {
  if (!details || typeof details !== 'object' || Object.keys(details).length === 0) return undefined;
  const text = JSON.stringify(details, (key, value) => (SECRET_FIELDS.includes(key) ? undefined : value));
  return text.length > MAX_DETAILS ? { note: 'Too long to keep' } : JSON.parse(text);
}

export async function audit(db: Db, request: NextRequest, input: AuditInput): Promise<void> {
  const { hospitalId, kind, summary, user, recordId } = input;
  const patient = input.patientId
    ? await db.patient.findFirst({
        where: { hospitalId, OR: [{ id: input.patientId }, { uhid: input.patientId }] },
        select: { id: true, fullName: true },
      })
    : null;
  if (kind === 'VIEW') {
    const since = new Date(Date.now() - SAME_VIEW_MINUTES * 60_000);
    const seen = await db.auditEntry.findFirst({
      where: { hospitalId, kind, summary, staffId: user?.id, patientId: patient?.id ?? null, createdAt: { gt: since } },
      select: { id: true },
    });
    if (seen) return;
  }
  await db.auditEntry.create({
    data: {
      hospitalId,
      kind,
      summary,
      staffId: user?.id,
      staffName: user?.staffName ?? 'Unknown',
      patientId: patient?.id,
      patientName: patient?.fullName,
      recordId,
      details: withoutSecrets(input.details),
      ip: clientIp(request),
    },
  });
}

/** The documented address of a request: /api/patients/p1/care → /patients/{id}/care */
export function routePattern(request: NextRequest, params: Record<string, string>): string {
  const path = request.nextUrl.pathname.replace(/^\/api/, '');
  return params.id ? path.replace(/^(\/[^/]+)\/[^/]+/, '$1/{id}') : path;
}

/** What the request does, in the words of the API documentation. */
export const describeRequest = (method: string, pattern: string) =>
  endpoints.find((endpoint) => endpoint.method === method && endpoint.path === pattern)?.summary ?? `${method} ${pattern}`;

/** Which patient an existing record belongs to. Asked before a change, as the change may delete it. */
export async function patientOfRecord(db: Db, pattern: string, id: string | undefined): Promise<string | undefined> {
  if (!id) return undefined;
  const query = { where: { id }, select: { patientId: true } };
  const record = pattern.startsWith('/appointments/') ? await db.appointment.findUnique(query)
    : pattern.startsWith('/meal-orders/') ? await db.diet.findUnique(query)
    : pattern.startsWith('/patient-diets/') ? await db.patientDiet.findUnique(query)
    : pattern.startsWith('/panchakarma/') ? await db.panchakarmaProtocol.findUnique(query)
    : pattern.startsWith('/claims/') ? await db.claim.findUnique(query)
    : pattern.startsWith('/claim-payments/') ? (await db.claimPayment.findUnique({ where: { id }, select: { claim: { select: { patientId: true } } } }))?.claim
    : null;
  return record?.patientId ?? undefined;
}

/** Which patient a request is about, from its address, what was sent, or what came back. */
export function patientOf(pattern: string, params: Record<string, string>, body?: unknown, result?: unknown): string | undefined {
  if (pattern.startsWith('/patients/{id}')) return params.id;
  const from = (value: unknown) => {
    const id = (value as { patientId?: unknown } | null | undefined)?.patientId;
    return typeof id === 'string' && id ? id : undefined;
  };
  if (pattern === '/patients') return (result as { id?: string } | undefined)?.id;
  return from(body) ?? from(result) ?? from((result as { invoice?: unknown } | undefined)?.invoice);
}
