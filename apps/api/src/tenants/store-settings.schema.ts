import { z } from 'zod';
import { optionalText } from '../shared/http/required-text.js';
import { BRAND_COLORS } from './brand-colors.js';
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

// One spelling for each id: it is compared with the saved one and used in the path of a file.
const logoPhotoId = z.uuid('INVALID_PHOTO').transform((value) => value.toLowerCase());

/** The fields of the screen. Anything else is dropped, such as the lead time. */
export const storeSettingsSchema = z.object({
  name: storeName,
  slug,
  phone,
  pickupAddress: optionalText(200),
  timezone: z.enum(BRAZIL_TIMEZONES, { error: 'INVALID_TIMEZONE' }),
  maxAdvanceDays,
  // Absent keeps what is saved; `null` removes the logo.
  logoPhotoId: logoPhotoId.nullable().optional(),
  brandColor: z.enum(BRAND_COLORS, { error: 'INVALID_COLOR' }).optional(),
});

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const publicationSchema = z.object({ isPublished: z.boolean({ error: 'REQUIRED' }) });

export type PublicationInput = z.infer<typeof publicationSchema>;
