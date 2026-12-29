import { apiCollection } from '@/lib/collection';
import type { Treatment } from './logic';

export const treatmentStore = apiCollection<Treatment, Omit<Treatment, 'id'>>('treatments');
