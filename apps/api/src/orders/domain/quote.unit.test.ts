import { describe, expect, it } from 'vitest';
import { quote, type QuoteLine } from './quote.js';

const line = (changes: Partial<QuoteLine> = {}): QuoteLine => ({
  productId: 'bouquet',
  name: 'Buquê',
  isOnSale: true,
  priceCents: 15400,
  seenPriceCents: 15400,
  quantity: 2,
  ...changes,
});

const delivery = (lines: QuoteLine[], feeCents = 1800, seenFeeCents = 1800) =>
  quote({ lines, fulfillment: 'delivery', feeCents, seenFeeCents });

describe('quote of an order', () => {
  it('CHEC-21 charges the prices and the fee of the server', () => {
    const basket = line({ productId: 'basket', name: 'Cesta', priceCents: 9000, quantity: 1 });

    expect(delivery([line(), { ...basket, seenPriceCents: 1 }], 2000, 1)).toMatchObject({
      itemsTotalCents: 39800,
      feeCents: 2000,
      totalCents: 41800,
    });
  });

  it('CHEC-21 finds no change when the customer saw the current values', () => {
    expect(delivery([line()])).toEqual({
      itemsTotalCents: 30800,
      feeCents: 1800,
      totalCents: 32600,
      priceChanges: [],
      feeChange: null,
      unavailable: [],
    });
  });

  it('CHEC-23 charges no fee for a pickup, whatever the area asks', () => {
    const pickup = quote({
      lines: [line()],
      fulfillment: 'pickup',
      feeCents: 1800,
      seenFeeCents: 0,
    });

    expect(pickup).toMatchObject({ feeCents: 0, totalCents: 30800, feeChange: null });
  });

  it('CHEC-98 lists a price that rose and one that fell, with the same total', () => {
    const rose = line({ priceCents: 16000, seenPriceCents: 15000, quantity: 1 });
    const fell = line({
      productId: 'basket',
      name: 'Cesta',
      priceCents: 8000,
      seenPriceCents: 9000,
      quantity: 1,
    });

    expect(delivery([rose, fell])).toMatchObject({
      totalCents: 25800,
      priceChanges: [
        { productId: 'bouquet', name: 'Buquê', seenPriceCents: 15000, priceCents: 16000 },
        { productId: 'basket', name: 'Cesta', seenPriceCents: 9000, priceCents: 8000 },
      ],
    });
  });

  it('CHEC-21 lists a fee that changed, with what was seen and what it is now', () => {
    expect(delivery([line()], 2500, 1800)).toMatchObject({
      feeChange: { seenFeeCents: 1800, feeCents: 2500 },
      priceChanges: [],
      totalCents: 33300,
    });
  });

  it('CHEC-21 leaves a product that is not on sale out of the total, and names it', () => {
    const gone = line({ productId: 'vase', name: 'Vaso', isOnSale: false, seenPriceCents: 1 });

    expect(delivery([line(), gone])).toMatchObject({
      itemsTotalCents: 30800,
      totalCents: 32600,
      priceChanges: [],
      unavailable: [{ productId: 'vase', name: 'Vaso' }],
    });
  });
});
