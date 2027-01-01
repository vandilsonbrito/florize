import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmOrder } from '../src/orders/application/confirm-order.js';
import { DATE, NOW, OrdersApi } from './orders-api.js';
import { STORAGE_CREDENTIALS } from './seaweedfs.js';
import type { Person } from './store-api.js';

const MINUTE = 60_000;
const after = (minutes: number) => new Date(NOW.getTime() + minutes * MINUTE);
const NOT_FOUND = { status: 404, text: '{"code":"NOT_FOUND","message":"Not found"}' };

describe('one order, as the store reads it', () => {
  let shop: OrdersApi;
  let marina: Person;

  beforeAll(async () => {
    // The address of a photo is signed here, without asking the storage.
    for (const [name, value] of Object.entries(STORAGE_CREDENTIALS)) vi.stubEnv(name, value);
    shop = await OrdersApi.start();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
    marina = await shop.api.signUp('Marina Lopes', { tenantId: shop.stores.a, role: 'owner' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await shop?.api.stop();
  });

  const read = (id: string, person: Partial<Person> = marina) =>
    shop.api.send('GET', `/store/orders/${id}`, { cookie: person.cookie });

  async function buy(purchase: object = shop.purchase()): Promise<string> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>(
      'SELECT id FROM orders ORDER BY code DESC LIMIT 1',
    );
    return order!.id;
  }

  const ofTwoItems = () =>
    shop.purchase({
      items: [
        shop.line({ message: 'Com carinho' }),
        shop.line({ productId: shop.basket, quantity: 1, seenPriceCents: 8990 }),
      ],
      recipient: { name: 'Célia Nogueira', phone: '41900000150' },
    });

  const text = expect.any(String) as string;

  it('PEDI-31 gives what was bought, who takes part, where it goes and what happened', async () => {
    await shop.query(
      `INSERT INTO product_images (tenant_id, id, product_id, s3_key, position)
       VALUES ($1, $2, $3, 'second', 1), ($1, $4, $3, 'first', 0)`,
      [shop.stores.a, randomUUID(), shop.bouquet, randomUUID()],
    );
    const id = await buy(ofTwoItems());
    // The price and the name change after the purchase.
    await shop.query(`UPDATE products SET name = 'Outro', price_cents = 1`);

    const { status, body } = await read(id);

    expect(status).toBe(200);
    expect(body).toEqual({
      id,
      code: '1001',
      version: 1,
      status: 'pending_payment',
      date: DATE,
      startsAt: '08:00',
      endsAt: '12:00',
      fulfillment: 'delivery',
      reservationEndsAt: text,
      items: [
        {
          id: text,
          productName: 'Buquê',
          unitPriceCents: 15400,
          quantity: 2,
          message: 'Com carinho',
          photoUrl: expect.stringContaining('/first-small') as string,
        },
        {
          id: text,
          productName: 'Cesta',
          unitPriceCents: 8990,
          quantity: 1,
          message: null,
          photoUrl: null,
        },
      ],
      itemsTotalCents: 39790,
      deliveryFeeCents: 1800,
      totalCents: 41590,
      recipient: { name: 'Célia Nogueira', phone: '41900000150' },
      buyer: { name: 'Rafael Nogueira', phone: '41900000142', email: 'rafael@exemplo.com' },
      address: {
        cep: '80420000',
        street: 'Rua Fictícia',
        number: '85',
        complement: null,
        neighborhood: 'Batel',
        city: 'Curitiba',
      },
      history: [{ status: 'pending_payment', at: NOW.toISOString(), actorName: null }],
    });
  });

  it('PEDI-31 gives no address in a pickup', async () => {
    const id = await buy(shop.pickup());

    expect((await read(id)).body).toMatchObject({
      fulfillment: 'pickup',
      deliveryFeeCents: 0,
      address: null,
    });
  });

  it('PEDI-31 keeps the zero that starts a postal code', async () => {
    const id = await buy();
    await shop.query('UPDATE orders SET delivery_cep = 1310100');

    expect((await read(id)).body).toMatchObject({ address: { cep: '01310100' } });
  });

  it('PEDI-31 answers the same 404 to an order of another store and to a missing one', async () => {
    const id = await buy();
    const bia = await shop.api.signUp('Bia Ramos', { tenantId: shop.stores.b, role: 'owner' });

    expect(await read(id, bia)).toMatchObject(NOT_FOUND);
    expect(await read(randomUUID())).toMatchObject(NOT_FOUND);
    expect(await read('1001')).toMatchObject(NOT_FOUND);
  });

  it('PEDI-31 lets the staff read, and nobody without a session or a store', async () => {
    const id = await buy();
    const tiago = await shop.api.signUp('Tiago Reis', { tenantId: shop.stores.a, role: 'staff' });
    const bia = await shop.api.signUp('Bia Ramos');

    expect(await read(id, tiago)).toMatchObject({ status: 200 });
    expect(await read(id, {})).toMatchObject({ status: 401 });
    expect(await read(id, bia)).toMatchObject({ status: 403 });
  });

  it('PEDI-33 logs the ids of the order and of the person, and no personal data', async () => {
    const id = await buy(ofTwoItems());
    shop.api.app.clearLogs();

    await read(id);

    const logs = shop.api.app.logs();
    expect(logs).toContainEqual(
      expect.objectContaining({
        msg: 'order read',
        orderId: id,
        userId: marina.userId,
        tenantId: shop.stores.a,
      }),
    );
    const written = JSON.stringify(logs);
    for (const secret of ['Célia', 'Rafael', 'rafael@', '41900000', 'Fictícia', 'carinho']) {
      expect(written).not.toContain(secret);
    }
  });

  it('PEDI-85 names who made each change, even after leaving the team, newest first', async () => {
    const id = await buy();
    vi.setSystemTime(after(3));
    await shop.api.app.app.get(ConfirmOrder, { strict: false }).execute(shop.stores.a, id);
    const tiago = await shop.api.signUp('Tiago Reis', { tenantId: shop.stores.a, role: 'staff' });
    await shop.query(
      `INSERT INTO order_status_history
         (tenant_id, order_id, from_status, to_status, actor_user_id, created_at)
       VALUES ($1, $2, 'confirmed', 'in_preparation', $3, $4)`,
      [shop.stores.a, id, tiago.userId, after(10)],
    );
    await shop.api.changeMembership(tiago, 'revoked_at = now()');

    expect((await read(id)).body).toMatchObject({
      history: [
        { status: 'in_preparation', at: after(10).toISOString(), actorName: 'Tiago Reis' },
        { status: 'confirmed', at: after(3).toISOString(), actorName: null },
        { status: 'pending_payment', at: NOW.toISOString(), actorName: null },
      ],
    });
  });
});
