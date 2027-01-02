import { z } from 'zod';
import { ORDER_STATUSES } from '../domain/next-status.js';

export const advanceOrderSchema = z.object({
  version: z.int({ error: 'INVALID_VERSION' }).min(1, 'INVALID_VERSION'),
  status: z.enum(ORDER_STATUSES, { error: 'INVALID_STATUS' }),
});

export type AdvanceOrderInput = z.infer<typeof advanceOrderSchema>;
