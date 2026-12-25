import { describe, expect, it } from 'vitest';
import { listAddress, readListQuery } from './list-address';

describe('the address of the list', () => {
  it.each([
    [{ search: '', page: 1 }, '/painel/produtos'],
    [{ search: 'zínia & cia', page: 1 }, '/painel/produtos?busca=z%C3%ADnia+%26+cia'],
    [{ search: 'rosa', page: 3 }, '/painel/produtos?busca=rosa&pagina=3'],
  ])('PROD-54 writes %o', (query, address) => {
    expect(listAddress(query)).toBe(address);
  });

  it.each([
    [{}, { search: '', page: 1 }],
    [
      { busca: ' rosa ', pagina: '2' },
      { search: 'rosa', page: 2 },
    ],
    [
      { busca: ['a', 'b'], pagina: '0' },
      { search: 'a', page: 1 },
    ],
    [{ pagina: '1.5' }, { search: '', page: 1 }],
    [{ pagina: 'abc' }, { search: '', page: 1 }],
    [{ pagina: '1000000' }, { search: '', page: 1_000_000 }],
    [{ pagina: '99999999' }, { search: '', page: 1_000_000 }],
    [{ busca: 'x'.repeat(81) }, { search: 'x'.repeat(80), page: 1 }],
  ])('PROD-56 reads %o', (params, query) => {
    expect(readListQuery(params)).toEqual(query);
  });
});
