import { apiCollection } from '@/lib/collection';
import type { TherapyRoom } from './logic';

export const therapyRoomStore = apiCollection<TherapyRoom, Omit<TherapyRoom, 'id'>, Omit<TherapyRoom, 'id'>>('therapy-rooms');
