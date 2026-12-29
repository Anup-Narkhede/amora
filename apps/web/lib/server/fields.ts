import { z } from 'zod';

/** Building blocks for request checks. Business rules, and their messages, stay in each `logic.ts`. */
export const text = z.string().max(5_000);
export const isoDate = z.iso.date();
export const nothing = z.object({});
