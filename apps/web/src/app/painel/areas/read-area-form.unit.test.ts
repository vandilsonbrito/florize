import { describe, expect, it } from 'vitest';
import { readAreaForm } from './read-area-form';

const AREA = { name: 'Batel', cepStart: '80420000', cepEnd: '80440999', fee: '18,00' };
const SHORT_CEP = 'O CEP precisa de 8 números.';

const readWith = (changes: Partial<typeof AREA>) => readAreaForm({ ...AREA, ...changes });

describe('readAreaForm', () => {
  it('AREA-16 gives the values of the api, without the spaces of the name', () => {
    expect(readWith({ name: ' Batel ', fee: ' 18,00 ' })).toEqual({
      values: { name: 'Batel', cepStart: '80420000', cepEnd: '80440999', feeCents: 1800 },
    });
  });

  it.each([
    ['AREA-48', { cepEnd: '80420000' }],
    ['AREA-61', { name: 'a'.repeat(60), fee: '999,99' }],
    ['AREA-62', { fee: '0,00' }],
  ])('%s accepts %o', (_id, changes) => {
    expect(readWith(changes)).toHaveProperty('values');
  });

  it.each([
    ['AREA-14', { name: '  ' }, { name: 'Informe o nome da área.' }],
    ['AREA-14', { name: '\u200B \u2060' }, { name: 'Informe o nome da área.' }],
    ['AREA-60', { name: 'a'.repeat(61) }, { name: 'Use até 60 caracteres.' }],
    ['AREA-12', { cepStart: '8042000', cepEnd: '' }, { cepStart: SHORT_CEP, cepEnd: SHORT_CEP }],
    [
      'AREA-13',
      { cepEnd: '80419999' },
      { cepEnd: 'O CEP final deve ser igual ou maior que o inicial.' },
    ],
    ['AREA-15', { fee: '' }, { fee: 'Informe a taxa. Exemplo: 18,00.' }],
    ['AREA-15', { fee: '1.000,00' }, { fee: 'A taxa máxima é R$ 999,99.' }],
    ['AREA-76', { fee: '18.00' }, { fee: 'Use vírgula nos centavos. Exemplo: 18,00.' }],
  ])('%s refuses %o', (_id, changes, errors) => {
    expect(readWith(changes)).toEqual({ errors });
  });
});
