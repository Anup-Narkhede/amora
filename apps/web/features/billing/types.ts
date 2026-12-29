import type { CareRecord } from '../ipd/types';

export interface LineItem {
  description: string;
  amount: number;
  /** The inpatient therapy this bills, if any. */
  therapyId?: string;
  /** The separately charged meal this bills, if any. */
  mealId?: string;
  /** GST percentage. Zero for exempt healthcare. */
  gstRate?: number;
  sacCode?: string;
}

/** A line with its share of the discount and its GST worked out. */
export interface PricedItem extends LineItem {
  gstRate: number;
  sacCode: string;
  taxable: number;
  tax: number;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  patientId?: string;
  patientName: string;
  uhid?: string;
  serviceName: string;
  items: PricedItem[];
  discount: number;
  /** GST, already included in the amount. */
  taxAmount: number;
  /** What has to be paid. */
  amount: number;
  /** The part claimed from an insurer. The patient paid the rest. */
  insuranceAmount: number;
  /** Received from the insurer so far. */
  insuranceReceived: number;
  /** Still expected from the insurer. */
  insuranceDue: number;
  claimId?: string;
  status: string;
  paymentMode: string;
  date: string;
}

export interface TherapyOption {
  id: string;
  name: string;
  rate: number;
  gstRate?: number;
  sacCode?: string;
  source: 'CATALOG' | 'SCHEDULED_IPD' | 'CHARGED_MEAL' | 'DIET_LOG';
  therapyId?: string;
  mealId?: string;
  meta?: string;
}

export interface BillableCare {
  care: CareRecord;
  options: TherapyOption[];
}

/** Money received on a day. A bill waiting for an insurer isn't income until the insurer pays. */
export interface IncomeEntry {
  date: string;
  amount: number;
  items: LineItem[];
  paymentMode: string;
  /** False for a payment from an insurer, which belongs to a bill already counted. */
  isInvoice: boolean;
}
