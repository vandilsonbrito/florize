import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { CartItem } from './cart';

const line: CartItem = {
  id: 'line-1',
  productId: 'tulips',
  name: 'Tulipas',
  quantity: 2,
  message: 'Parabéns',
  seenPriceCents: 15900,
};
const other: CartItem = { ...line, id: 'line-2', productId: 'roses', message: '' };

const KEY = 'florize:cart:store-a';
const saved = (items: unknown) => JSON.stringify({ version: 1, items });

/** The storage of a browser, which can be told to refuse. */
function fakeStorage(refuses: { read?: boolean; write?: boolean } = {}) {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      if (refuses.read) throw new Error('SecurityError');
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (refuses.write) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

/** Each call is a new page: the module keeps nothing from the one before. */
async function openPage(storage: ReturnType<typeof fakeStorage>) {
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  return await import('./cart-storage');
}

const add = (item: CartItem) => (items: CartItem[]) => [...items, item];

beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
});

test('VITR-41 shows the same items on the next visit', async () => {
  const storage = fakeStorage();
  (await openPage(storage)).changeCart('store-a', add(line));

  const next = await openPage(storage);

  expect(next.readCart('store-a')).toEqual([line]);
  expect(next.keepsData()).toBe(true);
});

test('VITR-42 keeps one cart for each store', async () => {
  const page = await openPage(fakeStorage());

  page.changeCart('store-a', add(line));
  page.changeCart('store-b', add(other));

  expect(page.readCart('store-a')).toEqual([line]);
  expect(page.readCart('store-b')).toEqual([other]);
});

test('VITR-91 empties the cart of one store and keeps the others', async () => {
  const page = await openPage(fakeStorage());
  page.changeCart('store-a', add(line));
  page.changeCart('store-b', add(other));

  page.clearCart('store-a');

  expect(page.readCart('store-a')).toEqual([]);
  expect(page.readCart('store-b')).toEqual([other]);
});

test('VITR-92 names the cart by the id of the store, not by its address', async () => {
  const storage = fakeStorage();

  (await openPage(storage)).changeCart('store-a', add(line));

  expect([...storage.data.keys()]).toEqual([KEY]);
});

test('VITR-43 adds to what another tab saved after this one had read', async () => {
  const storage = fakeStorage();
  const page = await openPage(storage);
  expect(page.readCart('store-a')).toEqual([]);
  storage.data.set(KEY, saved([line]));

  page.changeCart('store-a', add(other));

  expect(page.readCart('store-a')).toEqual([line, other]);
});

test('VITR-43 tells the screen about a change of another tab', async () => {
  const page = await openPage(fakeStorage());
  const listener = vi.fn();
  const stop = page.subscribeCart(listener);

  window.dispatchEvent(new Event('storage'));
  stop();
  window.dispatchEvent(new Event('storage'));

  expect(listener).toHaveBeenCalledTimes(1);
});

test('VITR-43 tells the screen about a change of this tab', async () => {
  const page = await openPage(fakeStorage());
  const listener = vi.fn();
  page.subscribeCart(listener);

  page.changeCart('store-a', add(line));

  expect(listener).toHaveBeenCalledTimes(1);
});

test('VITR-90 keeps the cart, however long the customer takes to come back', async () => {
  vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00Z') });
  const storage = fakeStorage();
  (await openPage(storage)).changeCart('store-a', add(line));
  vi.setSystemTime(new Date('2037-01-01T12:00:00Z'));

  const next = await openPage(storage);

  expect(next.readCart('store-a')).toEqual([line]);
  vi.useRealTimers();
});

test('VITR-41 gives the same list while nothing changed', async () => {
  const page = await openPage(fakeStorage());
  page.changeCart('store-a', add(line));

  expect(page.readCart('store-a')).toBe(page.readCart('store-a'));
});

test('VITR-29 says that a refused change was not made, and saves nothing', async () => {
  const storage = fakeStorage();
  const page = await openPage(storage);

  expect(page.changeCart('store-a', (items) => items)).toBe(false);
  expect(storage.data.has(KEY)).toBe(false);
  expect(page.changeCart('store-a', add(line))).toBe(true);
});

describe('what cannot be read', () => {
  test.each([
    ['a broken text', '{'],
    ['another version', JSON.stringify({ version: 2, items: [line] })],
    ['no list', saved('tulips')],
    ['nothing', 'null'],
    ['an item that is not an object', saved([null])],
    ['an empty id', saved([{ ...line, id: '' }])],
    ['a number for the product', saved([{ ...line, productId: 7 }])],
    ['no name', saved([{ ...line, name: undefined }])],
    ['a text for the quantity', saved([{ ...line, quantity: '2' }])],
    ['no arrangement', saved([{ ...line, quantity: 0 }])],
    ['half an arrangement', saved([{ ...line, quantity: 1.5 }])],
    ['a message too long', saved([{ ...line, message: 'a'.repeat(201) }])],
    ['a price below zero', saved([{ ...line, seenPriceCents: -1 }])],
    ['more than 20 arrangements', saved([{ ...line, quantity: 19 }, other])],
  ])('VITR-44 opens an empty cart for %s', async (_case, text) => {
    const storage = fakeStorage();
    storage.data.set(KEY, text);

    const page = await openPage(storage);

    expect(page.readCart('store-a')).toEqual([]);
  });

  test('VITR-44 reads a message of 200 emojis', async () => {
    const storage = fakeStorage();
    const full = { ...line, message: '🌷'.repeat(200) };
    storage.data.set(KEY, saved([full]));

    expect((await openPage(storage)).readCart('store-a')).toEqual([full]);
  });
});

describe('a browser that does not keep data', () => {
  test.each([{ write: true }, { read: true, write: true }])(
    'VITR-45 keeps the cart in the page and says so (%o)',
    async (refuses) => {
      const page = await openPage(fakeStorage(refuses));

      expect(page.keepsData()).toBe(false);
      page.changeCart('store-a', add(line));
      page.changeCart('store-a', add(other));
      expect(page.readCart('store-a')).toEqual([line, other]);
      page.clearCart('store-a');
      expect(page.readCart('store-a')).toEqual([]);
    },
  );

  test('VITR-45 says so when the storage fills up later', async () => {
    const refuses = { write: false };
    const page = await openPage(fakeStorage(refuses));
    expect(page.keepsData()).toBe(true);
    page.changeCart('store-a', add(line));
    refuses.write = true;

    page.changeCart('store-a', add(other));

    expect(page.keepsData()).toBe(false);
    expect(page.readCart('store-a')).toEqual([line, other]);
  });
});
