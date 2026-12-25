import { z } from 'zod';

// PostgreSQL stores every other character of a text.
const REFUSED_CHARACTER = '\0';

// What takes no visible place: spaces and characters such as the zero width space.
const INVISIBLE = /[\p{White_Space}\p{Default_Ignorable_Code_Point}]/gu;

const hasVisible = (value: string) => value.replace(INVISIBLE, '') !== '';

/** A text without the spaces around it. Counts characters as the database does, and not `length`. */
export function requiredText(maxCharacters: number) {
  const filled = z.string({ error: 'REQUIRED' }).trim().refine(hasVisible, 'REQUIRED');
  return text(maxCharacters, filled);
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
