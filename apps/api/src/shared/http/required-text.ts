import { z } from 'zod';

// PostgreSQL stores every other character of a text.
const REFUSED_CHARACTER = '\0';

/** A text without the spaces around it. Counts characters as the database does, and not `length`. */
export function requiredText(maxCharacters: number) {
  return z
    .string({ error: 'REQUIRED' })
    .trim()
    .min(1, 'REQUIRED')
    .refine((value) => !value.includes(REFUSED_CHARACTER), 'INVALID_TEXT')
    .refine((value) => [...value].length <= maxCharacters, 'TOO_LONG');
}
