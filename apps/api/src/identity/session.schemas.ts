import { z } from 'zod';

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;

/** A malformed e-mail is not an error here: it has no account, like any other unknown one. */
export const signInSchema = z.object({
  email: z
    .string({ error: 'REQUIRED' })
    .trim()
    .min(1, 'REQUIRED')
    .max(MAX_EMAIL_LENGTH, 'TOO_LONG'),
  password: z
    .string({ error: 'REQUIRED' })
    .min(1, 'REQUIRED')
    // The normal form counts an accented letter as one character, whatever the keyboard.
    .refine((value) => [...value.normalize('NFC')].length <= MAX_PASSWORD_LENGTH, 'TOO_LONG'),
});

export type SignInInput = z.infer<typeof signInSchema>;
