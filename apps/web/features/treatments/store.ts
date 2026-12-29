import { apiCollection } from '@/lib/collection';
import type { GivenIn, Treatment } from './logic';

export const treatmentStore = apiCollection<Treatment, Omit<Treatment, 'id'>, { givenIn: GivenIn }>('treatments');
