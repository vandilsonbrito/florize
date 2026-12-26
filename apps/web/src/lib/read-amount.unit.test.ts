import { describe, expect, it } from 'vitest';
import { readAmount } from './read-amount';

const EXAMPLE = 'Exemplo: 18,00.';
const COMMA = `Use vírgula nos centavos. ${EXAMPLE}`;
const NOT_A_NUMBER = `Use só números. ${EXAMPLE}`;
const DECIMALS = `Use no máximo duas casas depois da vírgula. ${EXAMPLE}`;

describe('readAmount', () => {
  it.each([
    ['18,00', 1800],
    ['18', 1800],
    ['999,99', 99999],
    ['1.000,00', 100_000],
  ])('AREA-16 reads "%s" as %i cents', (text, cents) => {
    expect(readAmount(text, EXAMPLE)).toEqual({ cents });
  });

  it('AREA-62 reads "0,00" as zero', () => {
    expect(readAmount('0,00', EXAMPLE)).toEqual({ cents: 0 });
  });

  it('AREA-76 asks for a comma before the cents', () => {
    expect(readAmount('18.00', EXAMPLE)).toEqual({ error: COMMA });
  });

  it.each([
    ['abc', NOT_A_NUMBER],
    ['-5', NOT_A_NUMBER],
    ['1,999', DECIMALS],
  ])('AREA-15 refuses "%s"', (text, error) => {
    expect(readAmount(text, EXAMPLE)).toEqual({ error });
  });
});
