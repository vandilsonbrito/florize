// Spaces, line breaks and control characters, some of which also break a line.
const BLANKS = /[\s\p{Cc}]+/gu;
// Such as U+202E, which shows what comes after it from right to left.
const DIRECTION_CONTROLS = /\p{Bidi_Control}/gu;

/**
 * People choose these names: a line break in one would let them write lines of the e-mail, and a
 * direction control would turn around how the rest of the line is read.
 */
export const inOneLine = (name: string): string =>
  name.replace(DIRECTION_CONTROLS, '').replace(BLANKS, ' ').trim();
