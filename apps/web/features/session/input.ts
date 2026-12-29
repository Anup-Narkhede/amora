import { z } from 'zod';
import { text } from '@/lib/server/fields';

export const signInInput = z.object({ hospitalId: text, staffId: text, pin: text });
export const pinChangeInput = z.object({ current: text, next: text });
