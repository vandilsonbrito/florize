import { describe, expect, it } from 'vitest';
import { readProductForm } from './read-product-form';

const VALID = { name: 'Tulipas', description: 'Dez.', price: '159,00' };

describe('readProductForm', () => {
  it('PROD-11 gives what the api takes', () => {
    expect(readProductForm({ name: ' Tulipas ', description: ' Dez. ', price: '159,00' })).toEqual({
      values: { name: 'Tulipas', description: 'Dez.', priceCents: 15900 },
    });
  });

  it('PROD-81 takes a description with only spaces as none', () => {
    expect(readProductForm({ ...VALID, description: '  \n ' })).toMatchObject({
      values: { description: null },
    });
  });

  it('PROD-70 takes the name and the description at their limits', () => {
    const atLimit = { ...VALID, name: 'a'.repeat(80), description: 'b'.repeat(1000) };

    expect(readProductForm(atLimit)).toHaveProperty('values');
  });

  it('PROD-70 counts an emoji as one character, as the api does', () => {
    const typed = { name: '🌷'.repeat(80), description: '🌷'.repeat(1000), price: '1' };

    expect(readProductForm(typed)).toHaveProperty('values');
    expect(readProductForm({ ...typed, name: '🌷'.repeat(81) })).toHaveProperty('errors.name');
  });

  it('PROD-09 PROD-10 PROD-69 names all that is wrong at once', () => {
    expect(readProductForm({ name: ' ', description: 'b'.repeat(1001), price: '0' })).toEqual({
      errors: {
        name: 'Informe o nome do arranjo.',
        description: 'Use até 1.000 caracteres.',
        price: 'O preço mínimo é R$ 0,01.',
      },
    });
  });

  it('PROD-68 refuses a name of 81 characters', () => {
    expect(readProductForm({ ...VALID, name: 'a'.repeat(81) })).toEqual({
      errors: { name: 'Use até 80 caracteres.' },
    });
  });
});
