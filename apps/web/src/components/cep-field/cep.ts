const CEP_LENGTH = 8;
const NUMBERS_BEFORE_HYPHEN = 5;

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
  const start = raw.slice(0, isHyphenDeleted ? caret - 1 : caret);
  const typed = keepNumbers(start + raw.slice(caret));
  const digits = limitLength(previous, typed);
  const ignoredCount = typed.length - digits.length;

  return {
    digits,
    caret: formatCaret(keepNumbers(start).length - ignoredCount),
    isNewComplete: digits.length === CEP_LENGTH && digits !== previous,
  };
}

/** A complete CEP does not change when one more number arrives, not even in the middle. */
function limitLength(previous: string, typed: string): string {
  if (typed.length > CEP_LENGTH && previous.length === CEP_LENGTH) return previous;
  return typed.slice(0, CEP_LENGTH);
}

/** The cursor counts numbers, and the hyphen moves it one place. */
function formatCaret(numbersBefore: number): number {
  return numbersBefore > NUMBERS_BEFORE_HYPHEN ? numbersBefore + 1 : numbersBefore;
}
