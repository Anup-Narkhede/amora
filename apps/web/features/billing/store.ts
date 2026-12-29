import { DEMO_INVOICES } from '@/lib/demoData';
import { KEYS, LEGACY_KEYS } from '@/lib/storageKeys';
import { createCollection } from '@/lib/store';
import { normalizeInvoice } from './logic';
import type { Invoice } from './types';

export const invoiceStore = createCollection<Invoice>(KEYS.invoices, {
  seed: DEMO_INVOICES,
  otherKeys: [KEYS.invoicesOld],
  legacyKeys: [LEGACY_KEYS.invoices],
  mergeOlder: true,
  normalize: normalizeInvoice,
});
