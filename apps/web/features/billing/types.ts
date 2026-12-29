import type { CareRecord } from '../ipd/types';

export interface LineItem {
  description: string;
  amount: number;
  /** The inpatient therapy this bills, if any. */
  therapyId?: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  patientId?: string;
  patientName: string;
  uhid?: string;
  serviceName: string;
  items?: LineItem[];
  amount: number;
  status: string;
  paymentMode: string;
  date: string;
}

export interface TherapyOption {
  id: string;
  name: string;
  rate: number;
  source: 'CATALOG' | 'SCHEDULED_IPD' | 'DIET_LOG';
  therapyId?: string;
  meta?: string;
}

export interface BillableCare {
  care: CareRecord;
  options: TherapyOption[];
}
