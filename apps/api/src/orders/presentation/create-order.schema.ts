import { z } from 'zod';
import { BadRequestError } from '../../shared/errors/app-errors.js';
import { optionalText, requiredText } from '../../shared/http/required-text.js';
import type { CreateOrderInput } from '../application/create-order-input.js';

const MAX_UNITS = 20;
const MAX_MESSAGE = 200;
const MAX_NAME = 120;
const MAX_STREET = 120;
const MAX_NUMBER = 10;
const MAX_COMPLEMENT = 60;
const MAX_NEIGHBORHOOD = 80;
const MAX_CITY = 80;
const MAX_EMAIL = 254;

const PHONE_PUNCTUATION = /[\s()-]/g;
const MOBILE_PHONE = /^[0-9]{11}$/;

// One spelling for each id: it is compared with what the database gives.
const id = z.uuid('INVALID').transform((value) => value.toLowerCase());

const cents = z.int({ error: 'INVALID_PRICE' }).min(0, 'INVALID_PRICE');

const phoneText = z
  .string({ error: 'INVALID_PHONE' })
  .transform((value) => value.replace(PHONE_PUNCTUATION, ''));

const phone = phoneText.refine((value) => MOBILE_PHONE.test(value), 'INVALID_PHONE');

const optionalPhone = phoneText
  .nullable()
  .transform((value) => value || null)
  .refine((value) => value === null || MOBILE_PHONE.test(value), 'INVALID_PHONE');

const item = z.object({
  productId: id,
  quantity: z
    .int({ error: 'INVALID_QUANTITY', abort: true })
    .min(1, { error: 'INVALID_QUANTITY', abort: true }),
  message: optionalText(MAX_MESSAGE),
  seenPriceCents: cents,
});

// Each line has at least one arrangement, so there are never more lines than arrangements.
const items = z
  .array(item, { error: 'REQUIRED' })
  .min(1, 'REQUIRED')
  .max(MAX_UNITS, { error: 'TOO_MANY_UNITS', abort: true })
  .refine(
    (lines) => lines.reduce((units, line) => units + line.quantity, 0) <= MAX_UNITS,
    'TOO_MANY_UNITS',
  );

const slot = z.object(
  {
    windowId: id,
    // PostgreSQL has no year zero.
    date: z.iso
      .date({ error: 'INVALID_DATE' })
      .refine((date) => !date.startsWith('0000'), 'INVALID_DATE'),
  },
  { error: 'REQUIRED' },
);

const buyer = z.object(
  {
    name: requiredText(MAX_NAME),
    email: requiredText(MAX_EMAIL).pipe(z.email('INVALID_EMAIL')),
    phone,
  },
  { error: 'REQUIRED' },
);

/** `null` when the buyer is who receives or picks up. */
const recipient = z
  .object({ name: requiredText(MAX_NAME), phone: optionalPhone }, { error: 'REQUIRED' })
  .nullable();

const address = z.object(
  {
    cep: z
      .string({ error: 'INVALID_CEP' })
      .trim()
      .regex(/^\d{5}-?\d{3}$/, { error: 'INVALID_CEP', abort: true })
      .transform((value) => value.replace('-', '')),
    street: requiredText(MAX_STREET),
    number: requiredText(MAX_NUMBER),
    complement: optionalText(MAX_COMPLEMENT),
    neighborhood: requiredText(MAX_NEIGHBORHOOD),
    city: requiredText(MAX_CITY),
  },
  { error: 'REQUIRED' },
);

const purchase = z.object({ items, slot, seenFeeCents: cents, buyer, recipient });

export const createOrderSchema = z.discriminatedUnion(
  'fulfillment',
  [
    purchase.extend({ fulfillment: z.literal('delivery'), address }),
    purchase.extend({ fulfillment: z.literal('pickup'), address: z.null({ error: 'INVALID' }) }),
  ],
  { error: 'INVALID' },
) satisfies z.ZodType<CreateOrderInput>;

/** The `Idempotency-Key` header, which tells a repeated purchase from a new one. */
export function readIdempotencyKey(header: string | undefined): string {
  const key = id.safeParse(header);
  if (!key.success) throw new BadRequestError('IDEMPOTENCY_KEY_REQUIRED');
  return key.data;
}
