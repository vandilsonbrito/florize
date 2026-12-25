import { describe, expect, it } from 'vitest';
import { createProductSchema, updateProductSchema } from './product.schemas.js';

const ID = '0b6f8a1e-2c3d-4e5f-8a6b-7c8d9e0f1a2b';
const photo = (number: number) => `0197a1b2-c3d4-7e5f-8a6b-00000000000${number}`;
const PRODUCT = {
  name: 'Buquê de astromélias',
  description: 'Astromélias em rosa.',
  priceCents: 18900,
  isAvailable: true,
  photoIds: [photo(1)],
};

const read = (changes: object) => updateProductSchema.parse({ ...PRODUCT, ...changes });

/** The path and the code of each refusal. */
function refusals(changes: object) {
  const result = updateProductSchema.safeParse({ ...PRODUCT, ...changes });
  return (result.error?.issues ?? []).map(({ path, message }) => [path.join('.'), message]);
}

describe('the data of a product', () => {
  it('PROD-70 accepts the limits of the name, the description and the price', () => {
    const limits = {
      name: 'ã'.repeat(80),
      description: '🌷'.repeat(1000),
      priceCents: 1_000_000,
    };

    expect(read(limits)).toMatchObject(limits);
    expect(read({ name: 'a', priceCents: 1 })).toMatchObject({ name: 'a', priceCents: 1 });
  });

  it('PROD-09 refuses a name that is missing, empty or only spaces', () => {
    for (const name of [undefined, null, '', '   ', '\u200b']) {
      expect(refusals({ name }), String(name)).toEqual([['name', 'REQUIRED']]);
    }
  });

  it('PROD-68 refuses a name of 81 characters', () => {
    expect(refusals({ name: 'a'.repeat(81) })).toEqual([['name', 'TOO_LONG']]);
  });

  it('PROD-69 refuses a description of 1001 characters', () => {
    expect(refusals({ description: 'a'.repeat(1001) })).toEqual([['description', 'TOO_LONG']]);
  });

  it('PROD-81 keeps an empty description, or one of spaces, as none', () => {
    for (const description of ['', '  \n ', null]) {
      expect(read({ description }).description, String(description)).toBeNull();
    }
  });

  it('PROD-11 keeps the price in cents, as received', () => {
    expect(read({ priceCents: 18900 }).priceCents).toBe(18900);
  });

  it.each([undefined, null, '18900', 0, -1, 1_000_001, 189.5, Number.NaN])(
    'PROD-10 refuses the price %s',
    (priceCents) => {
      expect(refusals({ priceCents })).toEqual([['priceCents', 'INVALID_PRICE']]);
    },
  );

  it('PROD-09 names every invalid field at once', () => {
    expect(refusals({ name: '', description: 'a'.repeat(1001), priceCents: 0 })).toEqual([
      ['name', 'REQUIRED'],
      ['description', 'TOO_LONG'],
      ['priceCents', 'INVALID_PRICE'],
    ]);
  });

  it('PROD-23 accepts 6 photos, and refuses 7', () => {
    const photoIds = [1, 2, 3, 4, 5, 6].map(photo);

    expect(read({ photoIds }).photoIds).toEqual(photoIds);
    expect(refusals({ photoIds: [...photoIds, photo(7)] })).toEqual([
      ['photoIds', 'TOO_MANY_PHOTOS'],
    ]);
  });

  it('PROD-23 refuses a repeated photo, written in any case', () => {
    for (const second of [photo(1), photo(1).toUpperCase()]) {
      expect(refusals({ photoIds: [photo(1), second] })).toEqual([['photoIds', 'INVALID_PHOTO']]);
    }
  });

  it('PROD-22 refuses a list of photos that is not one of ids', () => {
    for (const photoIds of [undefined, 'a', ['../other-store/photo'], [null]]) {
      expect(refusals({ photoIds })[0]?.[1], String(photoIds)).toBe('INVALID_PHOTO');
    }
  });

  it('PROD-39 accepts a save that does not say whether the product is available', () => {
    expect(read({ isAvailable: undefined }).isAvailable).toBeUndefined();
    expect(read({ isAvailable: false }).isAvailable).toBe(false);
    expect(refusals({ isAvailable: 'yes' })).toEqual([['isAvailable', 'REQUIRED']]);
  });

  it('PROD-45 drops a store sent in the body', () => {
    expect(read({ tenantId: ID })).not.toHaveProperty('tenantId');
  });

  it('PROD-08 asks a new product for its id, in lower case', () => {
    const created = createProductSchema.parse({ ...PRODUCT, id: ID.toUpperCase() });

    expect(created.id).toBe(ID);
    for (const id of [undefined, 'one']) {
      expect(createProductSchema.safeParse({ ...PRODUCT, id }).success, id).toBe(false);
    }
  });
});
