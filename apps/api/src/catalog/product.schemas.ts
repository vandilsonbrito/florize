import { z } from 'zod';
import { pageSchema, pageSchemaOf } from '../shared/http/pagination.js';
import { optionalText, requiredText } from '../shared/http/required-text.js';
import { toSearchName } from './search-name.js';

const MAX_PRICE_CENTS = 1_000_000;
const MAX_PHOTOS = 6;
// Two or three columns of the storefront end in a full line.
const STOREFRONT_PAGE_SIZE = 24;
// The most arrangements that one order takes.
const MAX_CART_IDS = 20;

// One spelling for each id: it is compared here and used in the path of a file.
const id = (code: string) => z.uuid(code).transform((value) => value.toLowerCase());

const priceCents = z
  .number({ error: 'INVALID_PRICE' })
  .int({ error: 'INVALID_PRICE', abort: true })
  .min(1, { error: 'INVALID_PRICE', abort: true })
  .max(MAX_PRICE_CENTS, 'INVALID_PRICE');

const photoIds = z
  .array(id('INVALID_PHOTO'), { error: 'INVALID_PHOTO' })
  .max(MAX_PHOTOS, 'TOO_MANY_PHOTOS')
  .refine((ids) => new Set(ids).size === ids.length, 'INVALID_PHOTO');

/** What the form of a product saves. */
export const updateProductSchema = z.object({
  name: requiredText(80),
  description: optionalText(1000),
  priceCents,
  // Sent only when the person changed the switch.
  isAvailable: z.boolean({ error: 'REQUIRED' }).optional(),
  photoIds,
});

/** A new product has its id chosen by the screen, so that sending it twice creates one. */
export const createProductSchema = updateProductSchema.extend({ id: id('INVALID') });

export const availabilitySchema = z.object({ isAvailable: z.boolean({ error: 'REQUIRED' }) });

export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const productListSchema = pageSchema.extend({
  search: z.string().default('').transform(toSearchName),
});

export type ProductListQuery = z.infer<typeof productListSchema>;

/** `?ids=a,b` asks which products of a cart are still on sale. */
const cartIds = z
  .string({ error: 'INVALID' })
  .transform((value) => value.split(','))
  .pipe(z.array(id('INVALID')).max(MAX_CART_IDS, 'TOO_MANY'));

export const storefrontListSchema = pageSchemaOf(STOREFRONT_PAGE_SIZE).extend({
  ids: cartIds.optional(),
});

export type StorefrontListQuery = z.infer<typeof storefrontListSchema>;
export type ProductInput = z.infer<typeof updateProductSchema>;
export type NewProductInput = z.infer<typeof createProductSchema>;
