import { z } from 'zod';
import { newAccountSchema } from '../identity/index.js';
import { requiredText } from '../shared/http/required-text.js';

const MAX_NAME_LENGTH = 80;

// Each rule stops at its error, so that the field has only one.
const slug = z
  .string({ error: 'REQUIRED' })
  .min(1, { error: 'REQUIRED', abort: true })
  .min(3, { error: 'TOO_SHORT', abort: true })
  .max(50, { error: 'TOO_LONG', abort: true })
  .regex(/^[a-z0-9-]+$/, 'INVALID_SLUG');

export const newStoreSchema = z.object({ storeName: requiredText(MAX_NAME_LENGTH), slug });

export type NewStoreInput = z.infer<typeof newStoreSchema>;

export const signupSchema = newStoreSchema.extend(newAccountSchema.shape);

export type SignupInput = z.infer<typeof signupSchema>;
