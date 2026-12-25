const CEP_LENGTH = 8;
export const NUMBERS_BEFORE_HYPHEN = 5;

const keepNumbers = (text: string) => text.replace(/\D/g, '');

export function formatCep(digits: string): string {
  if (digits.length <= NUMBERS_BEFORE_HYPHEN) return digits;
  return `${digits.slice(0, NUMBERS_BEFORE_HYPHEN)}-${digits.slice(NUMBERS_BEFORE_HYPHEN)}`;
}

interface CepInput {
  digits: string;
  /** Position of the cursor in the formatted CEP. */
  caret: number;
  /** Whether this change completed a CEP, which then needs a lookup. */
  isNewComplete: boolean;
}

/** Turns what the browser left in the field, with its cursor, into the next CEP. */
export function applyCepInput(previous: string, raw: string, caret: number): CepInput {
  const isHyphenDeleted = raw === previous && caret === NUMBERS_BEFORE_HYPHEN;
  // The hyphen comes back by itself, so deleting it deletes the number before it.
  const typedBefore = keepNumbers(raw.slice(0, isHyphenDeleted ? caret - 1 : caret));
  const [before, after] = limitLength(previous, typedBefore, keepNumbers(raw.slice(caret)));
  const digits = before + after;

  return {
    digits,
    caret: formatCaret(before.length),
    isNewComplete: digits.length === CEP_LENGTH && digits !== previous,
  };
}

/**
 * Cuts the numbers before and after the cursor to the length of a CEP. A complete CEP does not
 * change when more numbers arrive, not even in the middle, but another one can take its place.
 */
function limitLength(previous: string, before: string, after: string): [string, string] {
  const extra = before.length + after.length - CEP_LENGTH;
  if (extra <= 0) return [before, after];

  const beforeTyping = before.slice(0, -extra);
  if (beforeTyping + after === previous) return [beforeTyping, after];
  const start = before.slice(0, CEP_LENGTH);
  return [start, after.slice(0, CEP_LENGTH - start.length)];
}

/** The cursor counts numbers, and the hyphen moves it one place. */
function formatCaret(numbersBefore: number): number {
  return numbersBefore > NUMBERS_BEFORE_HYPHEN ? numbersBefore + 1 : numbersBefore;
}
