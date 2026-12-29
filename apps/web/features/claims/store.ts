import { request } from '@/lib/apiClient';
import { apiCollection } from '@/lib/collection';
import type { Patient } from '../patients/types';
import type { PaymentInput } from './logic';
import type { Claim, ClaimDetails, ClaimStatus, Insurer } from './types';

export type InsurerInput = Omit<Insurer, 'id'>;
export interface PolicyInput {
  insurerId: string;
  policyNo: string;
  memberId: string;
  validUntil: string;
}
export interface ClaimChange {
  status: ClaimStatus;
  insurerRef: string;
  approvedAmount: number | null;
  nextFollowUp: string;
  note: string;
}

const claimPath = (id: string, path = '') => `claims/${encodeURIComponent(id)}${path}`;

export const insurerStore = apiCollection<Insurer, InsurerInput, InsurerInput>('insurers');

export const policyStore = {
  save: (patientId: string, input: PolicyInput) => request<Patient>('PUT', `patients/${encodeURIComponent(patientId)}/insurance`, input),
  remove: (patientId: string) => request<Patient>('DELETE', `patients/${encodeURIComponent(patientId)}/insurance`),
};

export const claimStore = {
  path: 'claims',
  list: () => request<Claim[]>('GET', 'claims'),
  get: (id: string) => request<ClaimDetails>('GET', claimPath(id)),
  requestApproval: (input: { patientId: string; estimate: number; insurerRef: string }) =>
    request<ClaimDetails>('POST', 'claims', input),
  update: (id: string, change: ClaimChange) => request<ClaimDetails>('PATCH', claimPath(id), change),
  addFollowUp: (id: string, input: { kind: 'EMAIL' | 'CALL'; note: string; nextFollowUp: string }) =>
    request<ClaimDetails>('POST', claimPath(id, '/follow-ups'), input),
  addPayment: (id: string, input: PaymentInput) => request<ClaimDetails>('POST', claimPath(id, '/payments'), input),
  removePayment: (paymentId: string) => request<ClaimDetails>('DELETE', `claim-payments/${encodeURIComponent(paymentId)}`),
  close: (id: string, reason: string) => request<ClaimDetails>('POST', claimPath(id, '/close'), { reason }),
};
