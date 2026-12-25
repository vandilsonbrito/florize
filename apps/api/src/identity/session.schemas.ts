import { z } from 'zod';
import { requiredText } from '../shared/http/required-text.js';

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;

export const emailText = requiredText(MAX_EMAIL_LENGTH);

/** The spaces are part of the password. */
export const passwordText = z
  .string({ error: 'REQUIRED' })
  .min(1, { error: 'REQUIRED', abort: true })
  .refine((value) => countCharacters(value) <= MAX_PASSWORD_LENGTH, 'TOO_LONG');

/** A malformed e-mail is not an error here: it has no account, like any other unknown one. */
export const signInSchema = z.object({ email: emailText, password: passwordText });

export type SignInInput = z.infer<typeof signInSchema>;

/** The normal form counts an accented letter as one character, whatever the keyboard. */
export function countCharacters(password: string): number {
  return [...password.normalize('NFC')].length;
}
