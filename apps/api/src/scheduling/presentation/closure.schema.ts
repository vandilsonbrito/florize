import { z } from 'zod';
import { optionalText } from '../../shared/http/required-text.js';

export const closeDateSchema = z.object({
  reason: optionalText(100).default(null),
  expectedReservedUnits: z.int({ error: 'INVALID_RESERVED' }).min(0, 'INVALID_RESERVED'),
});
