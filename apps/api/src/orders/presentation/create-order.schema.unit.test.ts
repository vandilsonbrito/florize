import { describe, expect, it } from 'vitest';
import { BadRequestError } from '../../shared/errors/app-errors.js';
import { createOrderSchema, readIdempotencyKey } from './create-order.schema.js';

const PRODUCT = '01999999-9999-7999-8999-999999999999';

const item = { productId: PRODUCT, quantity: 2, message: 'Parabéns', seenPriceCents: 15400 };

const address = {
  cep: '80420000',
  street: 'Rua Fictícia',
  number: '85',
  complement: null,
  neighborhood: 'Batel',
  city: 'Curitiba',
};

const DELIVERY = {
  items: [item],
  slot: { windowId: PRODUCT, date: '2027-05-07' },
  fulfillment: 'delivery',
  seenFeeCents: 1800,
  buyer: { name: 'Rafael Nogueira', email: 'rafael@exemplo.com', phone: '41900000142' },
  recipient: { name: 'Célia Nogueira', phone: null },
  address,
};

const PICKUP = { ...DELIVERY, fulfillment: 'pickup', seenFeeCents: 0, address: null };

/** The fields that refuse the body, with their codes. */
function refusals(body: unknown): { path: string; code: string }[] {
  const result = createOrderSchema.safeParse(body);
  return (result.error?.issues ?? []).map(({ path, message }) => ({
    path: path.join('.'),
    code: message,
  }));
}

const withItem = (changes: object) => ({ ...DELIVERY, items: [{ ...item, ...changes }] });
const withBuyer = (changes: object) => ({ ...DELIVERY, buyer: { ...DELIVERY.buyer, ...changes } });
const withRecipient = (changes: object) => ({
  ...DELIVERY,
  recipient: { ...DELIVERY.recipient, ...changes },
});
const withAddress = (changes: object) => ({ ...DELIVERY, address: { ...address, ...changes } });

const emailOf = (length: number) => `${'a'.repeat(length - 12)}@exemplo.com`;

describe('schema of a purchase', () => {
  it('accepts a delivery and a pickup as the screen sends them', () => {
    expect(createOrderSchema.parse(DELIVERY)).toEqual(DELIVERY);
    expect(createOrderSchema.parse(PICKUP)).toEqual(PICKUP);
  });

  it('drops a field it does not know, such as a store in the body', () => {
    expect(createOrderSchema.parse({ ...DELIVERY, tenantId: PRODUCT })).toEqual(DELIVERY);
  });

  it('CHEC-27 accepts 20 arrangements in all, and not 21', () => {
    const lines = (...quantities: number[]) => ({
      ...DELIVERY,
      items: quantities.map((quantity) => ({ ...item, quantity })),
    });

    expect(refusals(lines(20))).toEqual([]);
    expect(refusals(lines(10, 10))).toEqual([]);
    expect(refusals(lines(21))).toEqual([{ path: 'items', code: 'TOO_MANY_UNITS' }]);
    expect(refusals(lines(10, 11))).toEqual([{ path: 'items', code: 'TOO_MANY_UNITS' }]);
  });

  it('CHEC-74 refuses a quantity that is not a whole number above zero', () => {
    for (const quantity of [0, -1, 1.5, '2', null]) {
      expect(refusals(withItem({ quantity })), String(quantity)).toEqual([
        { path: 'items.0.quantity', code: 'INVALID_QUANTITY' },
      ]);
    }
    expect(refusals({ ...DELIVERY, items: [] })).toEqual([{ path: 'items', code: 'REQUIRED' }]);
  });

  it('CHEC-75 accepts a card message of 200 characters, and not 201', () => {
    expect(refusals(withItem({ message: '🌷'.repeat(200) }))).toEqual([]);
    expect(refusals(withItem({ message: 'a'.repeat(201) }))).toEqual([
      { path: 'items.0.message', code: 'TOO_LONG' },
    ]);
    expect(createOrderSchema.parse(withItem({ message: '  ' })).items[0]!.message).toBeNull();
  });

  it.each([
    ['buyer.name', withBuyer, 'name', 120],
    ['recipient.name', withRecipient, 'name', 120],
    ['address.street', withAddress, 'street', 120],
    ['address.number', withAddress, 'number', 10],
    ['address.complement', withAddress, 'complement', 60],
    ['address.neighborhood', withAddress, 'neighborhood', 80],
    ['address.city', withAddress, 'city', 80],
  ])('CHEC-87 limits the size of %s', (path, change, field, max) => {
    expect(refusals(change({ [field]: 'a'.repeat(max) }))).toEqual([]);
    expect(refusals(change({ [field]: 'a'.repeat(max + 1) }))).toEqual([
      { path, code: 'TOO_LONG' },
    ]);
  });

  it('CHEC-87 accepts an e-mail of 254 characters, and not 255', () => {
    expect(refusals(withBuyer({ email: emailOf(254) }))).toEqual([]);
    expect(refusals(withBuyer({ email: emailOf(255) }))).toEqual([
      { path: 'buyer.email', code: 'TOO_LONG' },
    ]);
    expect(refusals(withBuyer({ email: 'rafael@exemplo' }))).toEqual([
      { path: 'buyer.email', code: 'INVALID_EMAIL' },
    ]);
  });

  it('CHEC-10 takes a phone of 11 numbers, with or without punctuation', () => {
    const parsed = createOrderSchema.parse(withBuyer({ phone: '(41) 90000-0142' }));
    expect(parsed.buyer.phone).toBe('41900000142');

    for (const phone of ['4190000014', '419000001420', '4190000014a', '', null]) {
      expect(refusals(withBuyer({ phone })), String(phone)).toEqual([
        { path: 'buyer.phone', code: 'INVALID_PHONE' },
      ]);
    }
    expect(refusals(withRecipient({ phone: '4190000014' }))).toEqual([
      { path: 'recipient.phone', code: 'INVALID_PHONE' },
    ]);
    expect(createOrderSchema.parse(withRecipient({ phone: '' })).recipient!.phone).toBeNull();
  });

  it('CHEC-88 accepts a number with letters and an empty complement', () => {
    const parsed = createOrderSchema.parse(withAddress({ number: 's/n', complement: '' }));

    expect(parsed.address).toMatchObject({ number: 's/n', complement: null });
  });

  it('CHEC-05 asks a delivery for the whole address, apart from the complement', () => {
    for (const field of ['street', 'number', 'neighborhood', 'city']) {
      expect(refusals(withAddress({ [field]: ' ' })), field).toEqual([
        { path: `address.${field}`, code: 'REQUIRED' },
      ]);
    }
    expect(refusals(withAddress({ cep: '8042000' }))).toEqual([
      { path: 'address.cep', code: 'INVALID_CEP' },
    ]);
    expect(refusals({ ...DELIVERY, address: null })).toEqual([
      { path: 'address', code: 'REQUIRED' },
    ]);
    expect(createOrderSchema.parse(withAddress({ cep: '80420-000' })).address!.cep).toBe(
      '80420000',
    );
  });

  it('CHEC-117 refuses a pickup without the name of who picks up', () => {
    const unnamed = { ...PICKUP, recipient: { name: ' ', phone: null } };

    expect(refusals(unnamed)).toEqual([{ path: 'recipient.name', code: 'REQUIRED' }]);
    // Without a recipient, the buyer picks up, and has a name.
    expect(refusals({ ...PICKUP, recipient: null })).toEqual([]);
    expect(
      refusals({ ...PICKUP, recipient: null, buyer: { ...DELIVERY.buyer, name: '' } }),
    ).toEqual([{ path: 'buyer.name', code: 'REQUIRED' }]);
  });

  it('refuses a slot, a fee, a price or a way of receiving that makes no sense', () => {
    const slot = (changes: object) => ({ ...DELIVERY, slot: { ...DELIVERY.slot, ...changes } });

    expect(refusals(slot({ date: '2027-02-30' }))).toEqual([
      { path: 'slot.date', code: 'INVALID_DATE' },
    ]);
    expect(refusals(slot({ windowId: 'morning' }))).toEqual([
      { path: 'slot.windowId', code: 'INVALID' },
    ]);
    expect(refusals(withItem({ productId: 'bouquet' }))).toEqual([
      { path: 'items.0.productId', code: 'INVALID' },
    ]);
    expect(refusals(withItem({ seenPriceCents: -1 }))).toEqual([
      { path: 'items.0.seenPriceCents', code: 'INVALID_PRICE' },
    ]);
    expect(refusals({ ...DELIVERY, seenFeeCents: 1.5 })).toEqual([
      { path: 'seenFeeCents', code: 'INVALID_PRICE' },
    ]);
    expect(refusals({ ...DELIVERY, fulfillment: 'drone' })).toEqual([
      { path: 'fulfillment', code: 'INVALID' },
    ]);
  });

  it('CHEC-33 refuses a purchase without a key that is a UUID', () => {
    expect(readIdempotencyKey(PRODUCT.toUpperCase())).toBe(PRODUCT);

    for (const key of [undefined, '', 'abc', `${PRODUCT}, ${PRODUCT}`]) {
      expect(() => readIdempotencyKey(key), String(key)).toThrow(BadRequestError);
      expect(() => readIdempotencyKey(key)).toThrow(
        expect.objectContaining({ code: 'IDEMPOTENCY_KEY_REQUIRED' }),
      );
    }
  });
});
