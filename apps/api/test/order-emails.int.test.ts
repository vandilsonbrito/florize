import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderEmails } from '../src/orders/application/order-emails.js';
import { OrderRepository } from '../src/orders/infrastructure/order.repository.js';
import { Reservations } from '../src/scheduling/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { StoresService } from '../src/tenants/index.js';
import { DATE, NOW, OrdersApi } from './orders-api.js';

describe('an order, as its e-mails write it', () => {
  let shop: OrdersApi;
  let emails: OrderEmails;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    const get = <T>(type: abstract new (...args: never[]) => T) =>
      shop.api.app.app.get(type, { strict: false });
    emails = new OrderEmails(
      get(DatabaseService),
      get(OrderRepository),
      get(Reservations),
      get(StoresService),
    );
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  async function buy(purchase: object = shop.purchase()): Promise<string> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    return order!.id;
  }

  const written = (changes: Record<string, unknown> = {}) => ({
    code: '1001',
    buyerEmail: 'rafael@exemplo.com',
    fulfillment: 'delivery',
    date: DATE,
    startsAt: '08:00',
    endsAt: '12:00',
    items: [{ productName: 'Buquê', quantity: 2 }],
    totalCents: 32600,
    storeName: 'Loja A',
    pickupAddress: null,
    ...changes,
  });

  it('ACOM-26 gives what the e-mails write, with the names of the purchase', async () => {
    const id = await buy();
    await shop.query(`UPDATE products SET name = 'Outro'`);

    expect(await emails.find(shop.stores.a, id)).toEqual(written());
  });

  it('ACOM-26 gives the pickup address of the store in a pickup', async () => {
    const id = await buy(shop.pickup());

    expect(await emails.find(shop.stores.a, id)).toEqual(
      written({
        fulfillment: 'pickup',
        totalCents: 30800,
        pickupAddress: 'Rua das Camélias, 210',
      }),
    );
  });

  it('ACOM-29 gives nothing for a cancelled order', async () => {
    const id = await buy();
    await shop.query(`UPDATE orders SET status = 'cancelled', holds_capacity = false`);

    expect(await emails.find(shop.stores.a, id)).toBeNull();
  });

  it('ACOM-26 does not give the order of another store', async () => {
    const id = await buy();

    await expect(emails.find(shop.stores.b, id)).rejects.toThrow();
  });
});
