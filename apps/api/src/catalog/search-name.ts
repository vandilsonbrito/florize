// The accents, once a letter is written as letter plus accent.
const MARKS = /\p{M}/gu;
// PostgreSQL does not keep it in a text.
const REFUSED_CHARACTER = /\0/g;

/** A name as the search compares it: without accents or upper case. */
export function toSearchName(text: string): string {
  return text.normalize('NFD').replace(MARKS, '').replace(REFUSED_CHARACTER, '').toLowerCase();
}
