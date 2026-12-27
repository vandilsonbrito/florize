/** What the tests of the purchase start from: a cart, a chosen time and what was typed. */
import type { Page } from 'playwright';
import type { CustomerData } from '../src/lib/customer-data';
import type { TimeChoice } from '../src/lib/time-choice';
import type { TestBrowser } from './browser';
import { SLUG } from './fake-storefront';

export const STORE = `/loja/${SLUG}`;
export const STORE_ID = 'store-casa-jacinta';
export const ORDERS = `POST /api/v1/stores/${SLUG}/orders`;
export const KEYS = {
  cart: `florize:cart:${STORE_ID}`,
  choice: `florize:time-choice:${STORE_ID}`,
  customer: `florize:customer:${STORE_ID}`,
};

export const DELIVERY: TimeChoice = {
  method: 'delivery',
  cep: '80420000',
  feeCents: 1800,
  address: { street: 'Rua Fictícia', neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
  date: '2027-05-07',
  windowId: 'window-1000',
  startsAt: '10:00',
  endsAt: '12:00',
};

export const TYPED: CustomerData = {
  buyer: { name: ' Rafael Nogueira ', email: 'rafael@exemplo.com', phone: '(41) 90000-0142' },
  isGift: true,
  recipient: { name: 'Célia Nogueira', phone: '' },
  address: { cep: '', street: '', neighborhood: '', city: '', number: '85', complement: '' },
};

export const CART = [
  {
    id: 'line-astromelias',
    productId: 'astromelias',
    name: 'Buquê de astromélias',
    quantity: 2,
    message: '',
    seenPriceCents: 15400,
  },
];

export interface Visit {
  path?: string;
  choice?: TimeChoice;
  data?: CustomerData;
  items?: typeof CART;
  width?: number;
}

/** The cart is kept by the browser and the rest by the tab, so all are put before the page. */
export async function visitWithPurchase(
  browser: TestBrowser,
  { path = '/dados', choice = DELIVERY, data = TYPED, items = CART, width = 390 }: Visit = {},
): Promise<Page> {
  const value = JSON.stringify({ version: 1, items });
  const page = await browser.openPage({
    path: `${STORE}/carrinho`,
    width,
    storageState: {
      cookies: [],
      origins: [{ origin: browser.url, localStorage: [{ name: KEYS.cart, value }] }],
    },
  });
  await page.evaluate(
    (entries) => entries.forEach(([key, text]) => sessionStorage.setItem(key!, text!)),
    [
      [KEYS.choice, JSON.stringify(choice)],
      [KEYS.customer, JSON.stringify(data)],
    ],
  );
  await page.goto(`${browser.url}${STORE}${path}`);
  return page;
}
