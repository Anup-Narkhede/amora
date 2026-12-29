import { addInvoice, invoiceInput, listInvoices } from '@/features/billing/server';
import { can } from '@/features/session/logic';
import { readRoute, writeRoute } from '@/lib/server/route';

export const dynamic = 'force-dynamic';

export const GET = readRoute(
  ({ db, hospitalId }) => listInvoices(db, hospitalId),
  (user) => can(user, 'billing', 'view') || can(user, 'reports', 'view')
);
export const POST = writeRoute(
  invoiceInput,
  ({ db, hospitalId, user }, input) => addInvoice(db, { hospitalId, staffName: user.staffName }, input),
  (user) => can(user, 'billing', 'view')
);
