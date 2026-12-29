import { request } from '@/lib/apiClient';
import type { BillableCare, IncomeEntry, Invoice, LineItem } from './types';

export interface NewInvoice {
  patientId?: string;
  patientName: string;
  items: LineItem[];
  discount?: number;
  insuranceAmount?: number;
  paymentMode: string;
}

export const invoiceStore = {
  path: 'invoices',
  list: () => request<Invoice[]>('GET', 'invoices'),
  create: (input: NewInvoice) => request<{ invoice: Invoice; settled: boolean }>('POST', 'invoices', input),
  listIncome: () => request<IncomeEntry[]>('GET', 'income'),
  getBillable: (patientId: string) =>
    request<BillableCare>('GET', `patients/${encodeURIComponent(patientId)}/billable`),
};
