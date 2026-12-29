import { request } from '@/lib/apiClient';
import type { Facility, HospitalSettings } from './logic';

export const settingsStore = {
  get: () => request<Facility>('GET', 'settings'),
  save: (settings: HospitalSettings) => request<Facility>('PUT', 'settings', settings),
};
