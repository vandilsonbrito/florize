import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider } from '../src/payments/index.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { NOW, OrdersApi } from './orders-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const MINUTE = 60_000;
const at = (milliseconds: number) => new Date(NOW.getTime() + milliseconds).toISOString();
const NOT_FOUND = { code: 'NOT_FOUND', message: expect.any(String) };

describe('the payment of an order, by its secret link', () => {
  const fake = new FakePaymentProvider();
  let shop: OrdersApi;

  beforeAll(async () => {
    shop = await OrdersApi.start();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    fake.reset();
    const provider = shop.api.app.app.get(PaymentProvider);
    vi.spyOn(provider, 'createCheckout').mockImplementation((asked) => fake.createCheckout(asked));
    await shop.reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const read = (token: string) => shop.api.send('GET', `/order-links/${token}/payment`);

  /** Buys, and gives the token that only the page of payment got. */
  async function buy(): Promise<string> {
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
    return fake.requests.at(-1)!.returnUrl.split('/').at(-1)!;
  }

  it('CHEC-70 ACOM-18 shows the payment of the order to who has its link', async () => {
    const token = await buy();
    vi.setSystemTime(new Date(at(3 * MINUTE)));

    const answer = await read(token);

    expect(answer.status, answer.text).toBe(200);
    expect(answer.body).toEqual({
      status: 'pending_payment',
      code: '1001',
      isSimulated: true,
      totalCents: 32600,
      buyerEmail: 'rafael@exemplo.com',
      paymentEndsAt: at(15 * MINUTE),
      reservationEndsAt: at(20 * MINUTE),
      serverNow: at(3 * MINUTE),
      store: {
        id: shop.stores.a,
        slug: 'loja-a',
        name: expect.any(String),
        timezone: 'America/Sao_Paulo',
      },
    });
  });

  it('CHEC-70 answers the same 404 to an altered link and to one that does not exist', async () => {
    const token = await buy();
    const altered = token.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A'));
    const unknown = createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', shop.stores.a);

    const answers = [await read(altered), await read(unknown), await read('x')];

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(answers[0]!.body).toEqual(NOT_FOUND);
    expect(new Set(answers.map(({ text }) => text)).size).toBe(1);
  });

  it('CHEC-70 opens with the store out of the air', async () => {
    const token = await buy();
    await shop.query('UPDATE tenants SET is_published = false');

    expect((await read(token)).status).toBe(200);
  });

  it('CHEC-70 does not write the link in the logs', async () => {
    const token = await buy();
    shop.api.app.clearLogs();

    await read(token);
    await read(`${token}x`);
    await shop.api.app.waitForLog(({ statusCode }) => statusCode === 404);

    expect(shop.api.app.rawLogs()).not.toContain(token);
  });

  it('CHEC-70 has no end of page for an order without one', async () => {
    fake.opening = 'failure';
    await shop.buy();
    const token = fake.requests[0]!.returnUrl.split('/').at(-1)!;

    expect((await read(token)).body).toMatchObject({ paymentEndsAt: null });
  });
});
