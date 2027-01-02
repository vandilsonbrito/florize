import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderRepository } from '../src/orders/infrastructure/order.repository.js';
import { ENV, type Env } from '../src/shared/config/env.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { NOW, OrdersApi } from './orders-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const MINUTE = 60_000;
const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

describe('the approval of a simulated payment', () => {
  let shop: OrdersApi;
  let env: Env;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    env = shop.api.app.app.get(ENV, { strict: false });
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
  });

  afterEach(() => {
    Object.assign(env, { PAYMENT_PROVIDER: 'simulated' });
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const approve = (token: string) =>
    shop.api.send('POST', `/order-links/${token}/simulated-payment`);
  const read = (token: string) => shop.api.send('GET', `/order-links/${token}/payment`);
  const statuses = () => shop.query('SELECT status FROM orders ORDER BY code');

  /** Buys, and gives the token of the link of the order. */
  async function buy(): Promise<string> {
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
    return (answer.body as { paymentUrl: string }).paymentUrl.split('/').at(-1)!;
  }

  it('PEDI-106 confirms the order of the link, and answers as the reading of its payment', async () => {
    const token = await buy();
    await buy();

    const answer = await approve(token);

    expect(answer.status, answer.text).toBe(200);
    expect(answer.body).toMatchObject({ status: 'confirmed', code: '1001', totalCents: 32600 });
    expect(answer.body).toEqual((await read(token)).body);
    expect(await statuses()).toEqual([{ status: 'confirmed' }, { status: 'pending_payment' }]);
  });

  it('PEDI-106 answers 404 to a link that does not exist', async () => {
    await buy();
    const unknown = createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', 'nobody');

    const answer = await approve(unknown);

    expect(answer).toMatchObject({ status: 404, body: NOT_FOUND });
    expect(await statuses()).toEqual([{ status: 'pending_payment' }]);
  });

  it('PEDI-108 answers 404, before reading the order, when the payment is not simulated', async () => {
    const token = await buy();
    const findLink = vi.spyOn(shop.api.app.app.get(OrderRepository, { strict: false }), 'findLink');
    Object.assign(env, { PAYMENT_PROVIDER: 'asaas' });

    const answer = await approve(token);

    expect(answer).toMatchObject({ status: 404, body: NOT_FOUND });
    expect(findLink).not.toHaveBeenCalled();
    expect(await statuses()).toEqual([{ status: 'pending_payment' }]);
    expect(await shop.query('SELECT status FROM payments')).toEqual([{ status: 'pending' }]);
  });

  it('PEDI-109 answers 409 after the time of the page, and changes nothing', async () => {
    const token = await buy();
    vi.setSystemTime(new Date(NOW.getTime() + 15 * MINUTE));

    const answer = await approve(token);

    expect(answer.status, answer.text).toBe(409);
    expect(answer.body).toMatchObject({ code: 'ORDER_EXPIRED' });
    expect(await statuses()).toEqual([{ status: 'pending_payment' }]);
  });

  it('PEDI-110 answers with success to two approvals at once, and keeps one record', async () => {
    const token = await buy();

    const answers = await Promise.all([approve(token), approve(token)]);

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    expect(
      await shop.query(`SELECT 1 FROM order_status_history WHERE to_status = 'confirmed'`),
    ).toHaveLength(1);
  });

  it('PEDI-112 gives the number of the order with its payment', async () => {
    const token = await buy();

    expect((await read(token)).body).toMatchObject({ status: 'pending_payment', code: '1001' });
  });
});
