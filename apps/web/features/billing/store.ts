import { request } from '@/lib/apiClient';
import type { BillableCare, Invoice, LineItem } from './types';

export interface NewInvoice {
  patientId?: string;
  patientName: string;
  items: LineItem[];
  amount: number;
  paymentMode: string;
}

export const invoiceStore = {
  path: 'invoices',
  list: () => request<Invoice[]>('GET', 'invoices'),
  create: (input: NewInvoice) => request<{ invoice: Invoice; settled: boolean }>('POST', 'invoices', input),
  getBillable: (patientId: string) =>
    request<BillableCare>('GET', `patients/${encodeURIComponent(patientId)}/billable`),
};
