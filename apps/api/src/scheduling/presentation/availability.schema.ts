import { z } from 'zod';
import { dayParamsSchema } from './day.schema.js';

/** A whole number from 1 to 20, written with its digits only: "1e1" and " 2" are refused. */
const quantity = z
  .string({ error: 'INVALID_QUANTITY' })
  .regex(/^([1-9]|1\d|20)$/, 'INVALID_QUANTITY')
  .transform(Number);

export const availabilityQuerySchema = z.object({
  quantity,
  date: dayParamsSchema.shape.date.optional(),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
