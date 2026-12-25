import { z } from 'zod';

/** A text without the spaces around it. Counts characters as the database does, and not `length`. */
export function requiredText(maxCharacters: number) {
  return z
    .string({ error: 'REQUIRED' })
    .trim()
    .min(1, 'REQUIRED')
    .refine((value) => [...value].length <= maxCharacters, 'TOO_LONG');
}
