import { apiCollection } from '@/lib/collection';
import type { RoomInput } from './logic';
import type { Room } from './types';

export const roomStore = apiCollection<Room, RoomInput, { toggleStatus: true }>('rooms');
