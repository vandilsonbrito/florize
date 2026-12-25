import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, type Product } from './catalog-api.js';

const WITHOUT_PHOTO = { code: 'PRODUCT_WITHOUT_PHOTO', message: 'Conflict with the current state' };

describe('the switch of a product', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  const turn = (id: string, isAvailable: boolean, person = catalog.owner) =>
    catalog.setAvailability(id, { isAvailable }, person);
  const isAvailable = async (id: string) => ((await catalog.read(id)).body as Product).isAvailable;

  it.each(['owner', 'staff'] as const)(
    'PROD-33 PROD-34 lets %s turn a product off and on',
    async (role) => {
      const { id } = await catalog.createProduct();

      const off = await turn(id, false, catalog[role]);
      const wasAvailable = await isAvailable(id);
      const on = await turn(id, true, catalog[role]);

      expect([off.status, off.text, wasAvailable]).toEqual([204, '', false]);
      expect([on.status, await isAvailable(id)]).toEqual([204, true]);
    },
  );

  it.each([true, false])('PROD-38 accepts the same request twice: %s', async (wanted) => {
    const { id } = await catalog.createProduct({ isAvailable: !wanted });

    const answers = await Promise.all([turn(id, wanted), turn(id, wanted, catalog.staff)]);

    expect(answers.map(({ status }) => status)).toEqual([204, 204]);
    expect(await isAvailable(id)).toBe(wanted);
  });

  it('PROD-77 refuses to turn on a product without photos, which stays off', async () => {
    const { id } = await catalog.createProduct({}, 0);
    const before = await catalog.snapshot();

    const answer = await turn(id, true);

    expect([answer.status, answer.body]).toEqual([409, WITHOUT_PHOTO]);
    expect(await catalog.snapshot()).toEqual(before);
    expect((await turn(id, false)).status).toBe(204);
  });

  it('PROD-36 changes only the switch of that product', async () => {
    await catalog.createProduct();
    const { id } = await catalog.createProduct();
    const before = await catalog.snapshot();

    await turn(id, false);

    const after = await catalog.snapshot();
    const changed = after.products!.filter((row) => !before.products!.includes(row));
    const previous = before.products!.filter((row) => !after.products!.includes(row));
    expect(changed).toHaveLength(1);
    expect(JSON.parse(changed[0]!)).toEqual({ ...JSON.parse(previous[0]!), is_available: false });
    expect({ ...after, products: [] }).toEqual({ ...before, products: [] });
  });

  it.each([true, false])('PROD-51 refuses to change an archived product to %s', async (wanted) => {
    const { id } = await catalog.createProduct();
    await catalog.archive(id);
    const before = await catalog.snapshot();

    const answer = await turn(id, wanted);

    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ code: 'PRODUCT_ARCHIVED' });
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-44 answers 404 for a product that is not there', async () => {
    for (const id of [randomUUID(), 'abc']) {
      expect((await turn(id, true)).status).toBe(404);
    }
  });

  it('PROD-32 refuses a body without the situation asked', async () => {
    const { id } = await catalog.createProduct();

    for (const body of [{}, { isAvailable: 'false' }]) {
      const answer = await catalog.setAvailability(id, body);

      expect(answer.status).toBe(422);
      expect(answer.body).toMatchObject({ fields: [{ path: 'isAvailable', code: 'REQUIRED' }] });
    }
  });

  it('PROD-78 ends unavailable when a product is turned on while saved without photos', async () => {
    for (let round = 0; round < 20; round += 1) {
      const { id } = await catalog.createProduct({ isAvailable: false });

      const [saved, turned] = await Promise.all([
        catalog.update(id, { photoIds: [] }),
        turn(id, true, catalog.staff),
      ]);

      expect(saved.status).toBe(200);
      // Turned on first and then saved, or refused after the save.
      expect([204, 409]).toContain(turned.status);
      expect(await isAvailable(id), `round ${round}`).toBe(false);
    }
  });

  it('PROD-78 waits for a save that holds the product before counting its photos', async () => {
    const { id } = await catalog.createProduct({ isAvailable: false });

    const turned = await catalog.asSuperuser(async (client) => {
      await client.query('BEGIN');
      await client.query('SELECT 1 FROM products WHERE id = $1 FOR UPDATE', [id]);
      const answer = turn(id, true);
      // The save that holds the row removes the photos while the switch waits.
      await new Promise((resolve) => setTimeout(resolve, 500));
      await client.query('DELETE FROM product_images WHERE product_id = $1', [id]);
      await client.query('COMMIT');
      return answer;
    });

    expect(turned.status).toBe(409);
    expect(await isAvailable(id)).toBe(false);
  });
});
