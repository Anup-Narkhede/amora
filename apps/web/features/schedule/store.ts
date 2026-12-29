import { request } from '@/lib/apiClient';
import type { ScheduledTherapy } from './logic';

export const scheduleStore = { list: () => request<ScheduledTherapy[]>('GET', 'schedule') };
