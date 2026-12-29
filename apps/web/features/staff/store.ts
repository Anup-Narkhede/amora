import { apiCollection } from '@/lib/collection';
import type { Permissions } from '../session/types';
import type { StaffInput } from './logic';
import type { Staff } from './types';

export const staffStore = apiCollection<Staff, StaffInput, { pin: string } | { permissions: Permissions }>('staff');
