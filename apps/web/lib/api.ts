import axios from 'axios';
import { getActiveHospitalId, getTenantData } from '@/services/tenantStorage';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach active tenant ID and session token (if present) without relying on legacy global keys
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const activeHospitalId = getActiveHospitalId();
    config.headers = config.headers || {};
    config.headers['X-Hospital-Id'] = activeHospitalId;

    const session = getTenantData<any | null>('active_user_session', null);
    const token = session?.token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
