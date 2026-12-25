import { z } from 'zod';

// PostgreSQL stores every other character of a text.
const REFUSED_CHARACTER = '\0';

/** A text without the spaces around it. Counts characters as the database does, and not `length`. */
export function requiredText(maxCharacters: number) {
  return text(maxCharacters, z.string({ error: 'REQUIRED' }).trim().min(1, 'REQUIRED'));
}

/** The same for a field that may be left empty: then it is `null`. */
export function optionalText(maxCharacters: number) {
  return text(maxCharacters, z.string({ error: 'REQUIRED' }).trim())
    .nullable()
    .transform((value) => value || null);
}

function text(maxCharacters: number, schema: z.ZodString) {
  return schema
    .refine((value) => !value.includes(REFUSED_CHARACTER), 'INVALID_TEXT')
    .refine((value) => [...value].length <= maxCharacters, 'TOO_LONG');
}
