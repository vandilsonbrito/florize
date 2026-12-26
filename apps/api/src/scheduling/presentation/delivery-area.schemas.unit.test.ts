import { describe, expect, it } from 'vitest';
import { cepQuerySchema, createAreaSchema, updateAreaSchema } from './delivery-area.schemas.js';

const AREA = { name: 'Batel', cepStart: '80420000', cepEnd: '80440999', feeCents: 1800 };

/** The field and the code of each refusal, or what was read. */
function read(changes: object = {}) {
  const { data, error } = updateAreaSchema.safeParse({ ...AREA, ...changes });
  return data ?? error!.issues.map(({ path, message }) => `${path.join('.')} ${message}`);
}

describe('fields of a delivery area', () => {
  it.each([
    ['80420000', '80420000'],
    ['80420-000', '80420000'],
    ['  80420-000 ', '80420000'],
    ['01001-000', '01001000'],
  ])('AREA-25 AREA-47 reads the CEP "%s" as %s', (typed, cep) => {
    expect(cepQuerySchema.parse({ cep: typed })).toEqual({ cep });
  });

  it.each([
    '8-0420000',
    '8042000',
    '804200000',
    '80420 000',
    '80420--000',
    '80.420-000',
    'abcdefgh',
    '',
    undefined,
    80420000,
    ['80420000'],
  ])('AREA-24 AREA-12 refuses the CEP %j', (cep) => {
    expect(cepQuerySchema.safeParse({ cep }).error?.issues).toMatchObject([
      { path: ['cep'], message: 'INVALID_CEP' },
    ]);
    expect(read({ cepStart: cep })).toEqual(['cepStart INVALID_CEP']);
  });

  it('AREA-13 AREA-48 refuses a start after the end and accepts them equal', () => {
    expect(read({ cepStart: '80440999', cepEnd: '80440999' })).toMatchObject({
      cepStart: '80440999',
      cepEnd: '80440999',
    });
    expect(read({ cepStart: '80441000' })).toEqual(['cepEnd END_BEFORE_START']);
  });

  it('AREA-14 AREA-60 AREA-61 accepts a name of 1 to 60 characters, without the spaces around', () => {
    expect(read({ name: ` ${'ã'.repeat(60)} ` })).toMatchObject({ name: 'ã'.repeat(60) });

    expect(read({ name: 'a'.repeat(61) })).toEqual(['name TOO_LONG']);
    for (const name of ['', '   ', undefined]) {
      expect(read({ name }), String(name)).toEqual(['name REQUIRED']);
    }
  });

  it('AREA-15 AREA-61 AREA-62 accepts a fee from zero to 99999 cents', () => {
    for (const feeCents of [0, 99999]) {
      expect(read({ feeCents })).toMatchObject({ feeCents });
    }
    for (const feeCents of [-1, 100000, 18.5, '1800', null, undefined]) {
      expect(read({ feeCents }), String(feeCents)).toEqual(['feeCents INVALID_FEE']);
    }
  });

  it('AREA-54 reads the id that the screen chose, in one spelling', () => {
    const id = '018F0000-0000-7000-8000-000000000001';

    expect(createAreaSchema.parse({ ...AREA, id })).toEqual({ ...AREA, id: id.toLowerCase() });
    expect(createAreaSchema.safeParse(AREA).error?.issues).toMatchObject([
      { path: ['id'], message: 'INVALID' },
    ]);
  });

  it('AREA-75 drops the situation and the store sent with the fields', () => {
    expect(read({ isActive: false, tenantId: 'x', id: 'y' })).toEqual(AREA);
  });
});
