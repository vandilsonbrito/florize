import { z } from 'zod';
import { endsAfterStart } from '../domain/week.js';
import { MAX_WINDOWS } from '../infrastructure/week.repository.js';

const time = z
  .string({ error: 'INVALID_TIME' })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'INVALID_TIME', abort: true });

const capacity = z
  .int({ error: 'INVALID_CAPACITY' })
  .min(1, 'INVALID_CAPACITY')
  .max(99, 'INVALID_CAPACITY');

const window = z
  .object({
    weekday: z
      .int({ error: 'INVALID_WEEKDAY' })
      .min(0, 'INVALID_WEEKDAY')
      .max(6, 'INVALID_WEEKDAY'),
    startsAt: time,
    endsAt: time,
    capacity,
  })
  .refine(endsAfterStart, { path: ['endsAt'], message: 'END_NOT_AFTER_START' });

export const saveWeekSchema = z.object({
  minLeadHours: z.literal([2, 4, 24], { error: 'INVALID_LEAD_TIME' }),
  windows: z.array(window, { error: 'REQUIRED' }).max(MAX_WINDOWS, 'TOO_MANY'),
});
