import { randomUUID } from 'node:crypto';
import { PinoLogger } from 'nestjs-pino';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpireOrder } from '../src/orders/application/expire-order.js';
import { PaymentProvider, Payments } from '../src/payments/index.js';
import { OutboxRunner } from '../src/shared/outbox/outbox-runner.js';
import { OutboxRepository } from '../src/shared/outbox/outbox.repository.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { NOW, OrdersApi } from './orders-api.js';

const MINUTE = 60_000;
const after = (milliseconds: number) => new Date(NOW.getTime() + milliseconds);

interface Order {
  id: string;
  status: string;
  holds_capacity: boolean;
  reservation_ends_at: Date;
}

describe('the expiry of an order', () => {
  const fake = new FakePaymentProvider();
  let shop: OrdersApi;
  let provider: PaymentProvider;
  let payments: Payments;
  let expiry: ExpireOrder;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    provider = shop.api.app.app.get(PaymentProvider);
    payments = shop.api.app.app.get(Payments, { strict: false });
    expiry = shop.api.app.app.get(ExpireOrder, { strict: false });
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    fake.reset();
    vi.spyOn(provider, 'createCheckout').mockImplementation((asked) => fake.createCheckout(asked));
    vi.spyOn(provider, 'isPaid').mockImplementation((id) => fake.isPaid(id));
    vi.spyOn(provider, 'cancel').mockImplementation((id) => fake.cancel(id));
    await shop.reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const readOrders = () => shop.query<Order & object>('SELECT * FROM orders ORDER BY code');
  const readOrder = async () => (await readOrders())[0]!;
  const readPayments = () =>
    shop.query<{ order_id: string; status: string }>('SELECT order_id, status FROM payments');
  const readChanges = () =>
    shop.query(
      `SELECT order_id, from_status, to_status, actor_user_id, created_at
       FROM order_status_history WHERE to_status <> 'pending_payment'`,
    );
  const reserved = async () => (await shop.kept()).reserved;
  const expire = ({ id }: Order) => expiry.execute(shop.stores.a, id);

  /** An order with a page of payment, at the end of its 20 minutes. */
  async function buyAndWait() {
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
    vi.setSystemTime(after(20 * MINUTE));
    return readOrder();
  }

  /** A purchase whose page did not open, with what repeats it. */
  async function buyWithoutPage() {
    const key = randomUUID();
    fake.opening = 'failure';
    const answer = await shop.buy(shop.purchase(), { key });
    fake.opening = 'created';
    expect(answer.status, answer.text).toBe(503);
    return () => shop.buy(shop.purchase(), { key });
  }

  async function expectExpired(order: Order) {
    expect(await readOrder()).toMatchObject({ status: 'expired', holds_capacity: false });
    expect(await reserved()).toBe(0);
    expect(await readChanges()).toEqual([
      {
        order_id: order.id,
        from_status: 'pending_payment',
        to_status: 'expired',
        actor_user_id: null,
        created_at: new Date(),
      },
    ]);
  }

  /** CHEC-81: which store, and why. */
  const expectLogged = (failure: string) =>
    expect(shop.api.app.logs()).toContainEqual(
      expect.objectContaining({ msg: 'order expired', tenantId: shop.stores.a, failure }),
    );

  async function expectUntouched(status = 'pending_payment') {
    expect(await readOrder()).toMatchObject({ status, holds_capacity: true });
    expect(await reserved()).toBe(2);
  }

  it('CHEC-53 CHEC-81 expires an order that was not paid and gives its places back', async () => {
    const order = await buyAndWait();

    await expire(order);

    await expectExpired(order);
    expect((await readOrder()).reservation_ends_at).toEqual(after(20 * MINUTE));
    expect(await readPayments()).toEqual([{ order_id: order.id, status: 'expired' }]);
    // CHEC-56: the provider was asked first.
    expect(fake.checked).toEqual(['fake_1']);
    expectLogged('not_paid');
  });

  it('PEDI-50 counts one more version when an order expires', async () => {
    const order = await buyAndWait();

    await expire(order);

    expect(await shop.query('SELECT version FROM orders')).toEqual([{ version: 2 }]);
  });

  it('CHEC-57 keeps an order that the provider says was paid', async () => {
    const order = await buyAndWait();
    fake.isAnswerPaid = true;

    await expire(order);

    await expectUntouched();
    expect(await readPayments()).toMatchObject([{ status: 'pending' }]);
    await shop.api.app.waitForLog(({ msg }) => msg === 'order paid, not expired');
  });

  it.each(['failure', 'silence'] as const)(
    'CHEC-58 expires the order when the provider answers with %s',
    async (checking) => {
      const order = await buyAndWait();
      fake.checking = checking;

      await expire(order);

      await expectExpired(order);
    },
    20_000,
  );

  it('CHEC-55 keeps the places at 16 minutes, when the page has expired', async () => {
    await shop.setCapacity(2);
    await shop.buy();
    const order = await readOrder();
    const runner = new OutboxRunner(
      shop.api.service,
      shop.api.app.app.get(OutboxRepository, { strict: false }),
      new PinoLogger({ pinoHttp: { level: 'silent' } }),
      {
        handlers: { 'order.expire': { run: async () => void (await expire(order)) } },
        maxAttempts: 1,
        retryBaseSeconds: 1,
      },
    );

    vi.setSystemTime(after(16 * MINUTE));
    await runner.runBatch();

    const [page] = await shop.query<{ checkout_expires_at: Date }>('SELECT * FROM payments');
    expect(page!.checkout_expires_at.getTime()).toBeLessThan(Date.now());
    await expectUntouched();
    expect((await shop.buy()).body).toMatchObject({ code: 'SLOT_FULL' });
  });

  it('CHEC-18 keeps the places taken equal to what the orders that hold them add up to', async () => {
    const buy = (quantity: number) => shop.buy(shop.purchase({ items: [shop.line({ quantity })] }));
    const places = () =>
      shop.query(
        `SELECT (SELECT sum(reserved_units)::int FROM capacity_slots) AS reserved,
                (SELECT sum(units)::int FROM orders WHERE holds_capacity) AS ordered`,
      );
    await buy(3);
    const first = await readOrder();
    await buy(2);
    expect(await places()).toEqual([{ reserved: 5, ordered: 5 }]);

    vi.setSystemTime(after(20 * MINUTE));
    await expire(first);

    expect(await places()).toEqual([{ reserved: 2, ordered: 2 }]);
  });

  it('CHEC-59 gives the places back once when it runs 50 times at once', async () => {
    const order = await buyAndWait();
    // The places of another order, which a second release would take.
    await shop.buy();

    await Promise.all(Array.from({ length: 50 }, () => expire(order)));

    expect(await reserved()).toBe(2);
    expect(await readChanges()).toHaveLength(1);
  });

  it('CHEC-60 changes nothing in an order confirmed while the provider was asked', async () => {
    const order = await buyAndWait();
    vi.spyOn(provider, 'isPaid').mockImplementation(async () => {
      await shop.query(`UPDATE orders SET status = 'confirmed'`);
      return false;
    });

    await expire(order);

    await expectUntouched('confirmed');
    expect(await readPayments()).toMatchObject([{ status: 'pending' }]);
  });

  it('CHEC-56 does not expire an order whose page was saved after the provider was asked', async () => {
    await buyWithoutPage();
    const order = await readOrder();
    const find = payments.findCheckoutId.bind(payments);
    vi.spyOn(payments, 'findCheckoutId').mockImplementationOnce(async (tx, orderId) => {
      const none = await find(tx, orderId);
      await shop.query(
        `INSERT INTO provider_checkouts (provider_checkout_id, tenant_id, order_id)
         VALUES ('late_1', $1, $2)`,
        [shop.stores.a, orderId],
      );
      return none;
    });

    expect(await expire(order)).toBe(false);
    await expectUntouched();

    expect(await expire(order)).toBe(true);
    expect(fake.checked).toEqual(['late_1']);
  });

  it('CHEC-42 expires a repeated purchase too late for a page, and answers 409', async () => {
    const repeat = await buyWithoutPage();
    vi.setSystemTime(after(5 * MINUTE + 1));

    const late = await repeat();
    const again = await repeat();

    expect([late.status, again.status], late.text).toEqual([409, 409]);
    expect(late.body).toEqual({ code: 'ORDER_EXPIRED', message: expect.any(String) });
    await expectExpired(await readOrder());
    expect((await readOrder()).reservation_ends_at).toEqual(after(5 * MINUTE + 1));
    expectLogged('no_page');
  });

  it('CHEC-42 keeps the order whose page is saved while a late repetition looks for it', async () => {
    const repeat = await buyWithoutPage();
    let open!: () => void;
    const held = new Promise<void>((resolve) => (open = resolve));
    let ask!: () => void;
    // Not `vi.waitFor`, which would move the stopped clock.
    const asked = new Promise<void>((resolve) => (ask = resolve));
    vi.spyOn(provider, 'createCheckout').mockImplementation(async (request) => {
      ask();
      await held;
      return fake.createCheckout(request);
    });
    vi.setSystemTime(after(5 * MINUTE));
    const first = repeat();
    await asked;
    vi.setSystemTime(after(5 * MINUTE + 1));
    const find = payments.findPage.bind(payments);
    vi.spyOn(payments, 'findPage').mockImplementationOnce(async (tx, orderId) => {
      const none = await find(tx, orderId);
      open();
      await first;
      return none;
    });

    const late = await repeat();

    expect(late.status, late.text).toBe(201);
    expect(late.body).toEqual((await first).body);
    await expectUntouched();
  });

  it('CHEC-45 gives no page for an order that expired while the page was made', async () => {
    vi.spyOn(provider, 'createCheckout').mockImplementation(async (request) => {
      await expire(await readOrder());
      return fake.createCheckout(request);
    });

    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(409);
    expect(await readPayments()).toEqual([]);
    expect(fake.cancelled).toEqual(['fake_1']);
    expect(await reserved()).toBe(0);
  });

  it('CHEC-80 keeps the order of a time that was blocked, and still expires it', async () => {
    const order = await buyAndWait();
    await shop.query('UPDATE capacity_slots SET is_blocked = true');

    await expectUntouched();
    await expire(order);

    await expectExpired(order);
  });

  it('CHEC-104 CHEC-105 CHEC-107 CHEC-108 expires one order and not the other of a buyer', async () => {
    await shop.setCapacity(4);
    await shop.buy();
    const first = await readOrder();
    vi.setSystemTime(after(MINUTE));
    await shop.buy(shop.purchase({ recipient: { name: 'Outra Pessoa', phone: null } }));
    const [kept, second] = await readOrders();
    expect(kept).toEqual(first);
    expect(await reserved()).toBe(4);
    const third = await shop.buy();
    expect([third.status, third.body]).toMatchObject([409, { code: 'SLOT_FULL' }]);

    vi.setSystemTime(after(20 * MINUTE));
    await expire(first);

    const [expired, other] = await readOrders();
    expect(expired).toMatchObject({ status: 'expired' });
    expect(other).toEqual(second);
    expect(await reserved()).toBe(2);
    expect(await readPayments()).toContainEqual({ order_id: second!.id, status: 'pending' });
  });
});
