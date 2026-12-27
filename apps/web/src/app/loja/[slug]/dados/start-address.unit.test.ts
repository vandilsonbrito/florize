import { describe, expect, it } from 'vitest';
import { startAddress } from './start-address';

const TYPED = {
  cep: '80420000',
  street: 'Rua Digitada',
  neighborhood: 'Bairro Digitado',
  city: 'Cidade Digitada',
  number: '85',
  complement: 'Ap. 32',
};
const FOUND = { street: 'Rua Fictícia', neighborhood: 'Batel', city: 'Curitiba', state: 'PR' };

describe('the address that the step starts with', () => {
  it('CHEC-06 keeps what the screen shows when the CEP gives the three parts', () => {
    const address = startAddress(TYPED, { cep: '80420000', address: FOUND });

    expect(address).toEqual({
      ...TYPED,
      street: 'Rua Fictícia',
      neighborhood: 'Batel',
      city: 'Curitiba',
    });
  });

  it('CHEC-07 keeps what was typed while the CEP misses one of the parts', () => {
    const address = startAddress(TYPED, {
      cep: '80420000',
      address: { ...FOUND, neighborhood: null },
    });

    expect(address).toEqual(TYPED);
  });
});
