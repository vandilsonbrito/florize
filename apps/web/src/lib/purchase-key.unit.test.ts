import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCustomerData, saveCustomerData } from './customer-data';
import { forgetPurchaseKey, getPurchaseKey } from './purchase-key';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const PURCHASE = {
  items: [{ productId: 'astromelias', quantity: 2, message: '', seenPriceCents: 15400 }],
  slot: { windowId: 'w1', date: '2027-05-07' },
  fulfillment: 'delivery',
  recipient: { name: 'Célia Nogueira', phone: null },
};

function memoryStorage() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, text: string) => void saved.set(key, text),
    removeItem: (key: string) => void saved.delete(key),
  };
}

const refused = () => {
  throw new Error('SecurityError');
};

beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()));
afterEach(() => {
  forgetPurchaseKey('store-a');
  vi.unstubAllGlobals();
});

describe('the key of a purchase', () => {
  it('CHEC-102 repeats the key of the same purchase in the tab', () => {
    const key = getPurchaseKey('store-a', PURCHASE);

    expect(key).toMatch(UUID);
    expect(getPurchaseKey('store-a', structuredClone(PURCHASE))).toBe(key);
  });

  it.each([
    ['cart', { items: [{ ...PURCHASE.items[0], quantity: 3 }] }],
    ['time', { slot: { windowId: 'w2', date: '2027-05-07' } }],
    ['way to receive', { fulfillment: 'pickup' }],
    ['data', { recipient: { name: 'Bia Souza', phone: null } }],
  ])('CHEC-103 makes another key when the %s changes', (_case, change) => {
    const key = getPurchaseKey('store-a', PURCHASE);

    expect(getPurchaseKey('store-a', { ...PURCHASE, ...change })).not.toBe(key);
  });

  it('CHEC-103 makes another key for another tab', () => {
    const key = getPurchaseKey('store-a', PURCHASE);
    vi.stubGlobal('sessionStorage', memoryStorage());

    expect(getPurchaseKey('store-a', PURCHASE)).not.toBe(key);
  });

  it('CHEC-103 keeps one key for each store', () => {
    const key = getPurchaseKey('store-a', PURCHASE);

    expect(getPurchaseKey('store-b', PURCHASE)).not.toBe(key);
    expect(getPurchaseKey('store-a', PURCHASE)).toBe(key);
  });

  it('CHEC-43 makes a new key after the order expired', () => {
    const key = getPurchaseKey('store-a', PURCHASE);

    forgetPurchaseKey('store-a');

    expect(getPurchaseKey('store-a', PURCHASE)).not.toBe(key);
  });

  it('CHEC-91 keeps what was typed when the key is forgotten', () => {
    const data = {
      buyer: { name: 'Rafael', email: 'rafael@exemplo.com', phone: '41900000142' },
      isGift: false,
      recipient: { name: '', phone: '' },
      address: { cep: '', street: '', neighborhood: '', city: '', number: '', complement: '' },
    };
    saveCustomerData('store-a', data);
    getPurchaseKey('store-a', PURCHASE);

    forgetPurchaseKey('store-a');

    expect(readCustomerData('store-a')).toEqual(data);
  });

  it.each(['{', 'null', '{"key":7}', '[1]'])(
    'CHEC-102 makes a key over a saved value that is %s',
    (text) => {
      sessionStorage.setItem('florize:purchase-key:store-a', text);

      expect(getPurchaseKey('store-a', PURCHASE)).toMatch(UUID);
    },
  );

  it('CHEC-102 repeats the key when the browser refuses its storage', () => {
    vi.stubGlobal('sessionStorage', { getItem: refused, setItem: refused, removeItem: refused });

    const key = getPurchaseKey('store-a', PURCHASE);

    expect(getPurchaseKey('store-a', PURCHASE)).toBe(key);
  });
});
