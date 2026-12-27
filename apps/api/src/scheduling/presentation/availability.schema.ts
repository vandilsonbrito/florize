import { z } from 'zod';
import { dayParamsSchema } from './day.schema.js';

/** A whole number from 1 to 20, written with its digits only: "1e1" and " 2" are refused. */
const quantity = z
  .string({ error: 'INVALID_QUANTITY' })
  .regex(/^([1-9]|1\d|20)$/, 'INVALID_QUANTITY')
  .transform(Number);

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A date and a time of the calendar of the store, as "2027-05-07T10:00". */
const dateAndTime = z.string({ error: 'INVALID_DATE' }).refine((value) => {
  const [date, time = '', ...rest] = value.split('T');
  return rest.length === 0 && TIME.test(time) && dayParamsSchema.shape.date.safeParse(date).success;
}, 'INVALID_DATE');

export const availabilityQuerySchema = z.object({
  quantity,
  date: dayParamsSchema.shape.date.optional(),
  after: dateAndTime.optional(),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
