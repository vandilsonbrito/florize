import { describe, expect, it } from 'vitest';
import { requiredText } from './required-text.js';

const parse = (value: string) => requiredText(80).safeParse(value);

describe('required text', () => {
  it.each([
    ['zero width spaces', '\u200B\u200B'],
    ['a zero width joiner and a space', '\u200D \u2060'],
    ['direction controls', '\u202E\u2069'],
    ['a soft hyphen', '\u00AD'],
    ['a filler letter', '\u3164'],
  ])('CONF-07 refuses as empty a text of only %s', (_what, value) => {
    expect(parse(value).error?.issues.map(({ message }) => message)).toEqual(['REQUIRED']);
  });

  it.each(['André', "Joana D'Ávila-Sá", '👩‍👩‍👧 Flores', 'محمد', 'Анна', '花子', 'क्ष', '!'])(
    'keeps %s as it was typed',
    (value) => {
      expect(parse(value)).toEqual({ success: true, data: value });
    },
  );
});
