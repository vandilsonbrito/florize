import { describe, expect, it } from 'vitest';
import { formatPrice } from '../../../lib/format-price';
import { describeSummary, describeFound } from './describe-products';

describe('describeSummary', () => {
  it.each([
    [7, 6, '7 arranjos, 6 à venda'],
    [1, 1, '1 arranjo, 1 à venda'],
    [2, 0, '2 arranjos, 0 à venda'],
  ])('PROD-31 counts %i products with %i on sale', (total, onSale, expected) => {
    expect(describeSummary({ total, onSale })).toBe(expected);
  });
});

describe('formatPrice', () => {
  it.each([
    [1, 'R$\u00a00,01'],
    [18900, 'R$\u00a0189,00'],
    [1_000_000, 'R$\u00a010.000,00'],
  ])('PROD-30 writes %i cents in reais', (cents, expected) => {
    expect(formatPrice(cents)).toBe(expected);
  });
});

describe('describeFound', () => {
  it.each([
    [0, 'Nada encontrado para “rosa”.'],
    [1, '1 arranjo encontrado'],
    [2, '2 arranjos encontrados'],
  ])('PROD-66 says what a search with %i products found', (found, message) => {
    expect(describeFound(found, 'rosa')).toBe(message);
  });
});
