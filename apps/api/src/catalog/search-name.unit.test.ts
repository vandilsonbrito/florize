import { describe, expect, it } from 'vitest';
import { toSearchName } from './search-name.js';

describe('the text compared by the search', () => {
  it('PROD-53 ignores accents and upper case', () => {
    expect(toSearchName('Zínias do CAMPO, à Vó Conceição')).toBe('zinias do campo, a vo conceicao');
  });

  it('PROD-53 keeps every other character, such as those of a pattern', () => {
    expect(toSearchName('100% _ \\ 🌷')).toBe('100% _ \\ 🌷');
  });

  it('PROD-53 drops the character that the database does not keep', () => {
    expect(toSearchName('ro\0sa')).toBe('rosa');
  });
});
