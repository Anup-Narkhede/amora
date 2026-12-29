import { apiCollection } from '@/lib/collection';
import type { PanchakarmaSession, ProtocolInput } from './logic';

export const panchakarmaStore = apiCollection<
  PanchakarmaSession,
  ProtocolInput & { patientId: string },
  { dayCompleted: true }
>('panchakarma');
