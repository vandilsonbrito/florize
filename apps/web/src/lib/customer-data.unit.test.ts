import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCustomerData, saveCustomerData, type CustomerData } from './customer-data';

const DATA: CustomerData = {
  buyer: { name: 'Rafael Nogueira', email: 'rafael@exemplo.com', phone: '41900000142' },
  isGift: true,
  recipient: { name: 'Célia Nogueira', phone: '' },
  address: {
    cep: '80420000',
    street: '',
    neighborhood: '',
    city: '',
    number: '85',
    complement: 'Ap. 32',
  },
};

function memoryStorage() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, text: string) => void saved.set(key, text),
  };
}

const refused = () => {
  throw new Error('SecurityError');
};

beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe('what the customer typed', () => {
  it('CHEC-89 gives back in the same tab what was typed in the store', () => {
    saveCustomerData('store-a', DATA);

    expect(readCustomerData('store-a')).toEqual(DATA);
  });

  it('CHEC-52 keeps the data of one store out of another', () => {
    saveCustomerData('store-a', DATA);

    expect(readCustomerData('store-b')).toBeNull();
  });

  it('CHEC-90 keeps the data only in the storage that ends with the tab', () => {
    const lasting = vi.fn();
    vi.stubGlobal('localStorage', { getItem: lasting, setItem: lasting });

    saveCustomerData('store-a', DATA);

    expect(sessionStorage.getItem('florize:customer:store-a')).not.toBeNull();
    expect(lasting).not.toHaveBeenCalled();
  });

  it.each([
    ['what is not JSON', '{'],
    ['another thing', '[1]'],
    ['no value', 'null'],
    ['no buyer', JSON.stringify({ ...DATA, buyer: undefined })],
    ['a number as name', JSON.stringify({ ...DATA, buyer: { ...DATA.buyer, name: 7 } })],
    ['a text as gift', JSON.stringify({ ...DATA, isGift: 'yes' })],
    ['a recipient without phone', JSON.stringify({ ...DATA, recipient: { name: 'Célia' } })],
    ['a null address', JSON.stringify({ ...DATA, address: null })],
    ['a number as number', JSON.stringify({ ...DATA, address: { ...DATA.address, number: 85 } })],
  ])('CHEC-89 ignores %s', (_case, text) => {
    sessionStorage.setItem('florize:customer:store-a', text);

    expect(readCustomerData('store-a')).toBeNull();
  });

  it('CHEC-89 goes on without the data when the browser refuses its storage', () => {
    vi.stubGlobal('sessionStorage', { getItem: refused, setItem: refused });

    expect(() => saveCustomerData('store-a', DATA)).not.toThrow();
    expect(readCustomerData('store-a')).toBeNull();
  });
});
