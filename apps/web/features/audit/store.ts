import { request } from '@/lib/apiClient';
import type { AuditPage } from './types';

export const auditStore = {
  list: (filters: Record<string, string>) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    return request<AuditPage>('GET', `audit?${query}`);
  },
};
