import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider } from '../src/payments/index.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { DATE, NOW, OrdersApi } from './orders-api.js';
import { STORAGE_CREDENTIALS } from './seaweedfs.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const NOT_FOUND = '{"code":"NOT_FOUND","message":"Not found"}';
const YEARS = 3 * 365 * 24 * 60 * 60 * 1_000;

describe('an order, followed by its secret link', () => {
  const fake = new FakePaymentProvider();
  let shop: OrdersApi;

  beforeAll(async () => {
    // The address of a photo is signed here, without asking the storage.
    for (const [name, value] of Object.entries(STORAGE_CREDENTIALS)) vi.stubEnv(name, value);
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
    vi.unstubAllEnvs();
    await shop?.api.stop();
  });

  const read = (token: string) => shop.api.send('GET', `/order-links/${token}`);

  /** Buys, and gives the token that only the page of payment got. */
  async function buy(purchase: object = shop.purchase()): Promise<string> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
    return fake.requests.at(-1)!.returnUrl.split('/').at(-1)!;
  }

  const full = () =>
    shop.purchase({
      items: [shop.line({ message: 'Com carinho' })],
      recipient: { name: 'Célia Nogueira', phone: '41900000150' },
    });

  const tracked = () => ({
    code: '1001',
    status: 'pending_payment',
    fulfillment: 'delivery',
    date: DATE,
    startsAt: '08:00',
    endsAt: '12:00',
    items: [
      {
        id: expect.any(String),
        productName: 'Buquê',
        quantity: 2,
        hasMessage: true,
        photoUrl: null,
      },
    ],
    itemsTotalCents: 30800,
    deliveryFeeCents: 1800,
    totalCents: 32600,
    recipientName: 'Célia Nogueira',
    isBuyerRecipient: false,
    neighborhood: 'Batel',
    history: [{ status: 'pending_payment', at: NOW.toISOString() }],
    store: {
      slug: 'loja-a',
      name: 'Loja A',
      timezone: 'America/Sao_Paulo',
      phone: '41900000210',
      pickupAddress: null,
      logoUrl: null,
      brandColor: 'rose',
    },
  });

  it('ACOM-18 shows exactly what the page shows, and nothing of the people or the card', async () => {
    const token = await buy(full());

    const answer = await read(token);

    expect(answer.status, answer.text).toBe(200);
    expect(answer.body).toEqual(tracked());
    for (const secret of ['Rua Fictícia', '80420000', 'rafael@', '41900000142', 'Rafael']) {
      expect(answer.text).not.toContain(secret);
    }
    expect(answer.text).not.toContain('41900000150');
    expect(answer.text).not.toContain('Com carinho');
  });

  it('ACOM-11 keeps the name of the purchase, and shows the current photo', async () => {
    const token = await buy();
    await shop.query(
      `INSERT INTO product_images (tenant_id, id, product_id, s3_key, position)
       VALUES ($1, $2, $3, 'first', 0)`,
      [shop.stores.a, randomUUID(), shop.bouquet],
    );
    await shop.query(`UPDATE products SET name = 'Outro', price_cents = 1`);

    expect((await read(token)).body).toMatchObject({
      items: [
        {
          productName: 'Buquê',
          hasMessage: false,
          photoUrl: expect.stringContaining('/first-small') as string,
        },
      ],
      itemsTotalCents: 30800,
    });
  });

  it('ACOM-18 gives the pickup address and no neighborhood in a pickup', async () => {
    const token = await buy(shop.pickup());

    expect((await read(token)).body).toMatchObject({
      fulfillment: 'pickup',
      neighborhood: null,
      deliveryFeeCents: 0,
      store: { pickupAddress: 'Rua das Camélias, 210' },
    });
  });

  it('ACOM-18 gives the history from the newest, without who made each change', async () => {
    const token = await buy();
    const marina = await shop.api.signUp('Marina Lopes', {
      tenantId: shop.stores.a,
      role: 'owner',
    });
    await shop.query(
      `INSERT INTO order_status_history
         (tenant_id, order_id, from_status, to_status, actor_user_id, created_at)
       SELECT tenant_id, id, 'confirmed', 'in_preparation', $1, $2 FROM orders`,
      [marina.userId, new Date(NOW.getTime() + 60_000)],
    );

    const answer = await read(token);

    expect((answer.body as { history: unknown }).history).toEqual([
      { status: 'in_preparation', at: new Date(NOW.getTime() + 60_000).toISOString() },
      { status: 'pending_payment', at: NOW.toISOString() },
    ]);
    expect(answer.text).not.toContain('Marina');
    expect(answer.text).not.toContain(marina.userId);
  });

  it('ACOM-18 changes nothing, and takes no other action', async () => {
    const token = await buy();
    const before = await shop.kept();

    await read(token);
    const answers = await Promise.all(
      (['POST', 'PUT', 'PATCH', 'DELETE'] as const).map((method) =>
        shop.api.send(method, `/order-links/${token}`),
      ),
    );

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect(await shop.kept()).toEqual(before);
  });

  it('ACOM-15 keeps only the hash of the token', async () => {
    const token = await buy();

    const [link] = await shop.query<{ token_hash: Buffer }>('SELECT * FROM order_links');

    expect(link!.token_hash).toHaveLength(32);
    expect(Object.values(link!).map(String).join()).not.toContain(token);
  });

  it('ACOM-18 answers the same 404 to an altered, cut, foreign or unknown token', async () => {
    const token = await buy();
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    const wrong = [
      token.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A')),
      token.slice(0, -1),
      createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', order!.id),
      createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', shop.stores.a),
    ];

    const answers = await Promise.all(wrong.map(read));

    expect(answers.map(({ status, text }) => ({ status, text }))).toEqual(
      wrong.map(() => ({ status: 404, text: NOT_FOUND })),
    );
  });

  it('ACOM-18 reads the order of the store of the link, and of no other', async () => {
    const ofA = await buy();
    const windowOfB = await shop.addWindow(shop.stores.b);
    const productOfB = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    const answer = await shop.buy(
      shop.purchase({
        items: [shop.line({ productId: productOfB })],
        slot: { windowId: windowOfB, date: DATE },
      }),
      { slug: 'loja-b' },
    );
    expect(answer.status, answer.text).toBe(201);

    const { body } = await read(ofA);

    expect(body).toMatchObject({ items: [{ productName: 'Buquê' }], store: { slug: 'loja-a' } });
  });

  it('ACOM-25 gives the phone that the store has now', async () => {
    const token = await buy();
    await shop.query(`UPDATE tenants SET phone = '41900000999' WHERE id = $1`, [shop.stores.a]);

    expect((await read(token)).body).toMatchObject({ store: { phone: '41900000999' } });
  });

  it('ACOM-18 gives no phone for a store out of the air that removed it', async () => {
    const token = await buy();
    await shop.query('UPDATE tenants SET is_published = false, phone = NULL');

    expect((await read(token)).body).toMatchObject({ store: { phone: null } });
  });

  it('ACOM-18 gives no pickup address for a store out of the air that removed it', async () => {
    const token = await buy(shop.pickup());
    await shop.query('UPDATE tenants SET is_published = false, pickup_address = NULL');

    expect((await read(token)).body).toMatchObject({ store: { pickupAddress: null } });
  });

  it('ACOM-41 still opens years later', async () => {
    const token = await buy();
    vi.setSystemTime(new Date(NOW.getTime() + YEARS));

    expect((await read(token)).status).toBe(200);
  });

  it('ACOM-42 opens with the store out of the air', async () => {
    const token = await buy();
    await shop.query('UPDATE tenants SET is_published = false');

    expect((await read(token)).status).toBe(200);
  });

  it('MARC-71 keeps the logo and the colour of a store out of the air', async () => {
    const token = await buy();
    const logoPhotoId = randomUUID();
    await shop.query(
      `UPDATE tenants SET is_published = false, logo_photo_id = $2, brand_color = 'leaf'
       WHERE id = $1`,
      [shop.stores.a, logoPhotoId],
    );

    const { store } = (await read(token)).body as { store: { logoUrl: string } };

    expect(store).toEqual({
      ...tracked().store,
      brandColor: 'leaf',
      logoUrl: expect.any(String) as string,
    });
    expect(new URL(store.logoUrl).pathname).toMatch(
      new RegExp(`/${shop.stores.a}/${logoPhotoId}-small$`),
    );
  });

  it('ACOM-15 does not write the token in the logs', async () => {
    const token = await buy();
    shop.api.app.clearLogs();

    await read(token);
    await read(`${token}x`);
    await shop.api.app.waitForLog(({ statusCode }) => statusCode === 404);

    expect(shop.api.app.rawLogs()).not.toContain(token);
  });
});
