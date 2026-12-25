import { describe, expect, it } from 'vitest';
import { formatAmount, readPrice } from './price';

const COMMA = 'Use vírgula nos centavos. Exemplo: 189,00.';
const EMPTY = 'Informe o preço. Exemplo: 189,00.';
const NOT_A_NUMBER = 'Use só números. Exemplo: 189,00.';
const DECIMALS = 'Use no máximo duas casas depois da vírgula. Exemplo: 189,00.';
const TOO_LOW = 'O preço mínimo é R$ 0,01.';
const TOO_HIGH = 'O preço máximo é R$ 10.000,00.';

describe('readPrice', () => {
  it.each([
    ['189', 18900],
    ['189,5', 18950],
    ['189,00', 18900],
    ['1.890,00', 189000],
    ['1890', 189000],
    [' 189,90 ', 18990],
    ['0,01', 1],
    ['10.000,00', 1_000_000],
    ['1,15', 115],
  ])('PROD-11 reads "%s" as %i cents', (text, cents) => {
    expect(readPrice(text)).toEqual({ cents });
  });

  it.each([
    ['', EMPTY],
    ['   ', EMPTY],
    ['abc', NOT_A_NUMBER],
    ['-5', NOT_A_NUMBER],
    ['18,9,0', NOT_A_NUMBER],
    ['1.89,00', NOT_A_NUMBER],
    ['189.00', COMMA],
    ['189.5', COMMA],
    ['1,999', DECIMALS],
    ['0', TOO_LOW],
    ['0,00', TOO_LOW],
    ['10.000,01', TOO_HIGH],
    ['99999999999999999999', TOO_HIGH],
  ])('PROD-10 refuses "%s"', (text, error) => {
    expect(readPrice(text)).toEqual({ error });
  });
});

describe('formatAmount', () => {
  it.each([
    [1, '0,01'],
    [18900, '189,00'],
    [189000, '1.890,00'],
    [1_000_000, '10.000,00'],
  ])('PROD-11 writes %i cents as it can be read again', (cents, text) => {
    expect(formatAmount(cents)).toBe(text);
    expect(readPrice(text)).toEqual({ cents });
  });
});
