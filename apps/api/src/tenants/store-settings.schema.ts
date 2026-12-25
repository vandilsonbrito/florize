import { z } from 'zod';
import { optionalText } from '../shared/http/required-text.js';
import { BRAZIL_TIMEZONES } from './brazil-timezones.js';
import { slug, storeName } from './store.schemas.js';

const PHONE_PUNCTUATION = /[\s()-]/g;
const PHONE_DIGITS = /^[0-9]{10,11}$/;

/** Only the area code and the number: whoever builds a WhatsApp link adds the `55`. */
const phone = z
  .string({ error: 'INVALID_PHONE' })
  .nullable()
  .transform((value) => value?.replace(PHONE_PUNCTUATION, '') || null)
  .refine((value) => value === null || PHONE_DIGITS.test(value), 'INVALID_PHONE');

const maxAdvanceDays = z
  .number({ error: 'OUT_OF_RANGE' })
  .int({ error: 'OUT_OF_RANGE', abort: true })
  .min(1, { error: 'OUT_OF_RANGE', abort: true })
  .max(365, 'OUT_OF_RANGE');

/** The six fields of the screen. Anything else is dropped, such as the lead time. */
export const storeSettingsSchema = z.object({
  name: storeName,
  slug,
  phone,
  pickupAddress: optionalText(200),
  timezone: z.enum(BRAZIL_TIMEZONES, { error: 'INVALID_TIMEZONE' }),
  maxAdvanceDays,
});

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const publicationSchema = z.object({ isPublished: z.boolean({ error: 'REQUIRED' }) });

export type PublicationInput = z.infer<typeof publicationSchema>;
