import { expect, test } from 'vitest';
import {
  describeCart,
  describeRemaining,
  describeBlocked,
  describePriceChange,
  describeSlots,
} from './cart-texts';

test.each([
  [1, '1 arranjo no carrinho'],
  [2, '2 arranjos no carrinho'],
])('VITR-31 names a cart of %i', (count, text) => {
  expect(describeCart(count)).toBe(text);
});

test.each([0, 1])('VITR-87 says nothing about preparing together with %i', (count) => {
  expect(describeSlots(count)).toBeUndefined();
});

test.each([
  [2, 'Vamos preparar os dois juntos, então mostramos só horários com pelo menos 2 vagas.'],
  [5, 'Vamos preparar os 5 juntos, então mostramos só horários com pelo menos 5 vagas.'],
])('VITR-88 asks for %i places', (count, text) => {
  expect(describeSlots(count)).toBe(text);
});

test.each([
  ['', 'Restam 200 de 200 caracteres'],
  ['a'.repeat(64), 'Restam 136 de 200 caracteres'],
  ['🌷', 'Restam 199 de 200 caracteres'],
  ['a'.repeat(199), 'Resta 1 de 200 caracteres'],
  ['a'.repeat(200), 'Restam 0 de 200 caracteres'],
])('VITR-25 tells what is left after %j', (message, text) => {
  expect(describeRemaining(message)).toBe(text);
});

test('VITR-82 says the old and the new price', () => {
  const text = describePriceChange(18900, 19900).replace(/\s/g, ' ');

  expect(text).toBe('O preço mudou: era R$ 189,00 e agora é R$ 199,00.');
});

test.each([
  [0, undefined],
  [1, 'Remova o arranjo indisponível para continuar.'],
  [2, 'Remova os arranjos indisponíveis para continuar.'],
])('VITR-85 says what to do with %i lines that are gone', (lines, text) => {
  expect(describeBlocked(lines)).toBe(text);
});
