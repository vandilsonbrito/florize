import { z } from 'zod';
import { capacity } from './save-week.schema.js';

export const dayParamsSchema = z.object({
  // PostgreSQL has no year zero.
  date: z.iso
    .date({ error: 'INVALID_DATE' })
    .refine((date) => !date.startsWith('0000'), 'INVALID_DATE'),
});

export const adjustCapacitySchema = z.object({ capacity });
