import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readTimeChoice, saveTimeChoice, type TimeChoice } from './time-choice';

const CHOICE: TimeChoice = {
  method: 'delivery',
  cep: '80420000',
  feeCents: 1800,
  address: { street: null, neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
  date: '2027-05-07',
  windowId: 'w1',
  startsAt: '10:00',
  endsAt: '12:00',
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

describe('the chosen time', () => {
  it('HORA-40 gives back what was chosen in the store', () => {
    saveTimeChoice('store-a', CHOICE);

    expect(readTimeChoice('store-a')).toEqual(CHOICE);
  });

  it('HORA-40 keeps the choice of one store out of another', () => {
    saveTimeChoice('store-a', CHOICE);

    expect(readTimeChoice('store-b')).toBeNull();
  });

  it.each([
    ['what is not JSON', '{'],
    ['another thing', '[1]'],
    ['no value', 'null'],
    ['another way to receive', JSON.stringify({ ...CHOICE, method: 'drone' })],
    ['a number as CEP', JSON.stringify({ ...CHOICE, cep: 80420000 })],
    ['a text as fee', JSON.stringify({ ...CHOICE, feeCents: '1800' })],
    ['a number as date', JSON.stringify({ ...CHOICE, date: 7 })],
    ['a number as time', JSON.stringify({ ...CHOICE, windowId: 1 })],
    ['a number as start', JSON.stringify({ ...CHOICE, startsAt: 10 })],
    ['no end', JSON.stringify({ ...CHOICE, endsAt: undefined })],
    ['a text as address', JSON.stringify({ ...CHOICE, address: 'Rua' })],
  ])('HORA-40 ignores %s', (_case, text) => {
    sessionStorage.setItem('florize:time-choice:store-a', text);

    expect(readTimeChoice('store-a')).toBeNull();
  });

  it('HORA-40 goes on without a choice when the browser refuses its storage', () => {
    vi.stubGlobal('sessionStorage', { getItem: refused, setItem: refused });

    expect(() => saveTimeChoice('store-a', CHOICE)).not.toThrow();
    expect(readTimeChoice('store-a')).toBeNull();
  });
});
