export type ClaimStatus =
  | 'APPROVAL_REQUESTED' | 'APPROVED' | 'READY' | 'SENT' | 'QUERY' | 'MARKED_PAID' | 'SETTLED' | 'REJECTED';

export interface Insurer {
  id: string;
  name: string;
  email: string;
  phone: string;
  followUpDays: number;
}

/** A patient's insurance. */
export interface Policy {
  insurerId: string;
  insurerName: string;
  policyNo: string;
  memberId: string;
  validUntil?: string;
}

export interface ClaimPayment {
  id: string;
  amount: number;
  tds: number;
  reference: string;
  date: string;
}

export interface ClaimEvent {
  id: string;
  kind: 'UPDATE' | 'EMAIL' | 'CALL' | 'PAYMENT';
  note: string;
  staffName: string;
  time: string;
}

export interface Claim {
  id: string;
  claimNo: string;
  insurerRef: string;
  patientId: string;
  patientName: string;
  uhid: string;
  insurer: Insurer;
  policyNo: string;
  invoiceNo?: string;
  status: ClaimStatus;
  claimedAmount: number;
  approvedAmount: number | null;
  writtenOff: number;
  payments: ClaimPayment[];
  openedOn: string;
  sentOn?: string;
  nextFollowUp?: string;
  closedOn?: string;
  /** Emails and calls so far. */
  followUps: number;
}

export interface ClaimDetails extends Claim {
  events: ClaimEvent[];
}
