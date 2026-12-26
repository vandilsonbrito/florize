import { describe, expect, test } from 'vitest';
import {
  acceptPrices,
  addItem,
  changeQuantity,
  countArrangements,
  cutMessage,
  removeItem,
  subtotalCents,
  updateItem,
  type CartItem,
} from './cart';

function line(changes: Partial<CartItem> = {}): CartItem {
  return {
    id: 'line-1',
    productId: 'tulips',
    name: 'Tulipas',
    quantity: 1,
    message: '',
    seenPriceCents: 15900,
    ...changes,
  };
}

const quantities = (items: CartItem[]) => items.map((item) => [item.id, item.quantity]);

describe('adding', () => {
  test('VITR-29 takes the twentieth arrangement', () => {
    const items = addItem([line({ quantity: 19 })], line({ id: 'line-2' }));

    expect(countArrangements(items)).toBe(20);
  });

  test('VITR-29 keeps the cart as it was past 20', () => {
    const full = [line({ quantity: 20 })];

    expect(addItem(full, line({ id: 'line-2' }))).toBe(full);
    expect(addItem(full, line({ id: 'line-2', productId: 'roses' }))).toBe(full);
  });

  test('VITR-29 refuses the whole quantity when only part of it fits', () => {
    const items = [line({ quantity: 19 })];

    expect(addItem(items, line({ id: 'line-2', quantity: 2 }))).toBe(items);
  });

  test.each(['', 'Parabéns'])('VITR-72 sums into the line with the message "%s"', (message) => {
    const items = addItem(
      [line({ message })],
      line({ id: 'line-2', message: `  ${message} `, quantity: 2, seenPriceCents: 17900 }),
    );

    expect(items).toEqual([line({ message, quantity: 3, seenPriceCents: 17900 })]);
  });

  test('VITR-73 opens another line for another message', () => {
    const items = addItem(
      [line({ message: 'Parabéns' })],
      line({ id: 'line-2', message: 'Saudade' }),
    );

    expect(quantities(items)).toEqual([
      ['line-1', 1],
      ['line-2', 1],
    ]);
  });

  test('VITR-73 opens another line for another arrangement with the same message', () => {
    const items = addItem([line()], line({ id: 'line-2', productId: 'roses' }));

    expect(items).toHaveLength(2);
  });

  test('VITR-74 keeps one message for all the arrangements of a line', () => {
    const items = addItem([], line({ message: ' Parabéns ', quantity: 3 }));

    expect(items).toEqual([line({ message: 'Parabéns', quantity: 3 })]);
  });

  test('VITR-26 keeps only the first 200 characters of the message', () => {
    const items = addItem([], line({ message: 'a'.repeat(201) }));

    expect(items[0]?.message).toBe('a'.repeat(200));
  });
});

test('VITR-26 counts an emoji as one of the 200 characters', () => {
  const exact = `${'🌷'.repeat(199)}a`;

  expect(cutMessage(exact)).toBe(exact);
  expect(cutMessage(`${exact}b`)).toBe(exact);
});

describe('editing', () => {
  const two = [line({ message: 'Parabéns' }), line({ id: 'line-2', message: 'Saudade' })];

  test('VITR-77 changes the same line', () => {
    const items = updateItem(two, line({ message: 'Com amor', quantity: 4 }));

    expect(items).toEqual([line({ message: 'Com amor', quantity: 4 }), two[1]]);
  });

  test('VITR-78 joins the line with the one that has the same message', () => {
    const items = updateItem(two, line({ id: 'line-2', message: 'Parabéns', quantity: 2 }));

    expect(items).toEqual([line({ id: 'line-2', message: 'Parabéns', quantity: 3 })]);
  });

  test('VITR-78 does not count the edited line twice when joining', () => {
    const items = [
      line({ quantity: 10, message: 'Parabéns' }),
      line({ id: 'line-2', quantity: 10, message: 'Saudade' }),
    ];

    const joined = updateItem(items, line({ id: 'line-2', quantity: 10, message: 'Parabéns' }));

    expect(quantities(joined)).toEqual([['line-2', 20]]);
  });

  test('VITR-24 refuses an edit that would pass 20 arrangements', () => {
    expect(updateItem(two, line({ message: 'Parabéns', quantity: 20 }))).toBe(two);
    expect(updateItem(two, line({ message: 'Saudade', quantity: 20 }))).toBe(two);
  });

  test('VITR-77 adds the line again when it has left the cart', () => {
    const items = updateItem([], line({ quantity: 2 }));

    expect(items).toEqual([line({ quantity: 2 })]);
  });
});

describe('quantity', () => {
  const two = [line({ quantity: 2 }), line({ id: 'line-2', productId: 'roses', quantity: 3 })];

  test('VITR-32 changes the quantity of one line', () => {
    expect(quantities(changeQuantity(two, 'line-2', 4))).toEqual([
      ['line-1', 2],
      ['line-2', 4],
    ]);
  });

  test('VITR-22 does not go below 1', () => {
    expect(changeQuantity(two, 'line-1', 0)).toBe(two);
  });

  test('VITR-34 stops at 20 arrangements in the whole cart', () => {
    expect(countArrangements(changeQuantity(two, 'line-1', 17))).toBe(20);
    expect(changeQuantity(two, 'line-1', 18)).toBe(two);
  });

  test('VITR-32 removes one line', () => {
    expect(quantities(removeItem(two, 'line-1'))).toEqual([['line-2', 3]]);
  });

  test('VITR-36 sums the price times the quantity of each line', () => {
    const subtotal = subtotalCents([
      { quantity: 2, priceCents: 18900 },
      { quantity: 1, priceCents: 11900 },
    ]);

    expect(subtotal).toBe(49700);
  });
});

describe('prices', () => {
  test('VITR-83 takes the current price as the seen one, only for what has one', () => {
    const line = (productId: string) => ({
      id: `line-${productId}`,
      productId,
      name: productId,
      quantity: 1,
      message: '',
      seenPriceCents: 100,
    });

    const items = acceptPrices([line('a'), line('b')], new Map([['a', 150]]));

    expect(items.map((item) => item.seenPriceCents)).toEqual([150, 100]);
  });
});
