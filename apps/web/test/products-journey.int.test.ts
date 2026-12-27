import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { killProcesses, startProcess } from '../../api/test/processes';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from '../../api/test/seaweedfs';
import { TEST_LINK_TOKEN_SECRET } from '../../api/test/test-env';
import { waitForForm } from './forms';
import { startWeb } from './web-server';

const OWNER = { name: 'Marina Lopes', email: 'marina@exemplo.com' };
const STAFF = { name: 'André Lima', email: 'andre@exemplo.com' };
const PASSWORD = 'uma senha de teste';
const LIST = '/painel/produtos';
const NAME = 'Buquê de girassóis';
const NEW_NAME = 'Buquê de tulipas';
// The machine of the CI is slow.
const PATIENCE = { timeout: 20_000, interval: 100 };
// Above the patience, so that a failure says what was missing.
const CASE_LIMIT_MS = 90_000;

/** Each photo has a size of its own: it is how the screens below are told one from another. */
const PHOTOS = {
  large: { name: 'grande.png', type: 'image/png', width: 2400, height: 1200, color: 'orange' },
  wide: { name: 'larga.jpg', type: 'image/jpeg', width: 300, height: 200, color: 'red' },
  tall: { name: 'alta.png', type: 'image/png', width: 200, height: 300, color: 'green' },
  square: { name: 'quadrada.jpg', type: 'image/jpeg', width: 400, height: 400, color: 'purple' },
};
type PhotoName = keyof typeof PHOTOS;
/** As they are after being sent: the large one is reduced to 1,600 px. */
const SENT: Record<PhotoName, string> = {
  large: '1600x800',
  wide: '300x200',
  tall: '200x300',
  square: '400x400',
};

interface PhotoFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

const SUITE = 'the journey of a product, with the real api, database and storage';

describe(SUITE, { timeout: CASE_LIMIT_MS }, () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: Browser;
  let url: string;
  let files: Record<PhotoName, PhotoFile>;
  let owner: Page;
  let pages: Page[] = [];

  beforeAll(async () => {
    [database, storage] = await Promise.all([startPostgres(), startSeaweedfs()]);
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    url = await startWeb({ API_URL: `http://127.0.0.1:${port}` });
    const api = startProcess('dist/main.js', {
      ...storage.env,
      ...STORAGE_CREDENTIALS,
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    browser = await chromium.launch();
    await createAccounts();
    owner = await signIn(OWNER.email);
    files = await drawPhotos(owner);
  }, 180_000);

  // The page of the owner stays: the cases continue one another.
  afterEach(async () => {
    await Promise.all(pages.filter((page) => page !== owner).map((page) => page.context().close()));
    pages = [owner];
  });

  afterAll(async () => {
    await browser?.close();
    killProcesses();
    await Promise.all([database?.stop(), storage?.stop()]);
  });

  /** By the api. The second person leaves the store of their own to be staff of the first. */
  async function createAccounts(): Promise<void> {
    for (const [index, person] of [OWNER, STAFF].entries()) {
      const response = await fetch(`${url}/api/v1/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: url },
        body: JSON.stringify({
          ...person,
          password: PASSWORD,
          storeName: 'Casa Jacinta',
          slug: `casa-jacinta-${index}`,
        }),
      });
      expect(response.status).toBe(201);
    }
    await database.queryAsSuperuser(
      `UPDATE memberships SET role = 'staff', tenant_id =
         (SELECT id FROM tenants WHERE slug = 'casa-jacinta-0')
       WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
      [STAFF.email],
    );
  }

  async function signIn(email: string): Promise<Page> {
    const page = await (await browser.newContext()).newPage();
    pages.push(page);
    await page.goto(`${url}/entrar`);
    await waitForForm(page);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/painel/pedidos');
    return page;
  }

  /** Real JPG and PNG files, drawn by the browser. */
  async function drawPhotos(page: Page): Promise<Record<PhotoName, PhotoFile>> {
    const drawn = await Promise.all(
      Object.entries(PHOTOS).map(async ([key, { name, type, ...drawing }]) => {
        const data = await page.evaluate(
          ([type, { width, height, color }]) => {
            const canvas = Object.assign(document.createElement('canvas'), { width, height });
            const context = canvas.getContext('2d')!;
            context.fillStyle = color;
            context.fillRect(0, 0, width, height);
            return canvas.toDataURL(type).split(',')[1]!;
          },
          [type, drawing] as const,
        );
        return [key, { name, mimeType: type, buffer: Buffer.from(data, 'base64') }] as const;
      }),
    );
    return Object.fromEntries(drawn) as Record<PhotoName, PhotoFile>;
  }

  const find = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const clickButton = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  const findRow = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });
  const findPhotos = (page: Page) => page.getByRole('main').getByRole('img');
  const findSwitch = (page: Page, name: string) =>
    page.getByRole('switch', { name: `${name} à venda` });
  const choose = (page: Page, ...names: PhotoName[]) =>
    page.locator('input[type=file]').setInputFiles(names.map((name) => files[name]));

  /** The size of each image on the screen, once its bytes arrived. `0x0` until then. */
  const readSizes = (page: Page, selector: string) =>
    page
      .locator(selector)
      .evaluateAll((images) =>
        (images as HTMLImageElement[]).map(
          (image) => `${image.naturalWidth}x${image.naturalHeight}`,
        ),
      );
  const expectFormPhotos = (page: Page, ...names: PhotoName[]) =>
    expect
      .poll(() => readSizes(page, 'main li img'), PATIENCE)
      .toEqual(names.map((name) => SENT[name]));

  /** Name, price and number of photos, and whether the switch is on. */
  async function expectRow(page: Page, name: string, price: string, photos: number, on = true) {
    const row = findRow(page, name);
    await row.waitFor();
    const cells = await row.locator('th, td').allInnerTexts();
    expect(cells.slice(0, 3).map((text) => text.trim())).toEqual([
      name,
      `R$\u00a0${price}`,
      String(photos),
    ]);
    expect(await findSwitch(page, name).getAttribute('aria-checked')).toBe(String(on));
  }

  /** The image of the row, which comes from the storage. */
  const expectMainPhoto = (page: Page, name: string, photo: PhotoName) =>
    expect
      .poll(() => readSizes(page, `tr:has-text("${name}") img`), PATIENCE)
      .toEqual([SENT[photo]]);

  async function openList(page = owner): Promise<void> {
    await page.goto(`${url}${LIST}`);
    await page.getByRole('heading', { level: 1, name: 'Produtos' }).waitFor();
  }

  async function openProduct(name: string): Promise<void> {
    await openList();
    await owner.getByRole('link', { name: `Editar ${name}` }).click();
    await waitForForm(owner);
  }

  async function openNewProduct(name: string, price: string): Promise<void> {
    await openList();
    await owner.getByRole('link', { name: 'Novo produto' }).click();
    await waitForForm(owner);
    await find(owner, 'Nome').fill(name);
    await find(owner, 'Preço (R$)').fill(price);
  }

  async function save(): Promise<void> {
    await clickButton(owner, 'Salvar produto');
    await owner.waitForURL((address) => address.pathname === LIST, PATIENCE);
  }

  async function search(text: string): Promise<void> {
    await find(owner, 'Buscar produto').fill(text);
    await owner.waitForURL((address) => address.searchParams.get('busca') === text, PATIENCE);
  }

  it('PROD-03 PROD-14 creates a product with three photos, shown from the storage', async () => {
    await openNewProduct(NAME, '189,00');

    await choose(owner, 'large', 'wide', 'tall');
    await expect.poll(() => findPhotos(owner).count(), PATIENCE).toBe(3);
    await save();

    await expectRow(owner, NAME, '189,00', 3);
    await expectMainPhoto(owner, NAME, 'large');
    await openProduct(NAME);
    await expectFormPhotos(owner, 'large', 'wide', 'tall');
  });

  it('PROD-04 PROD-15 edits name, price and photos, and the next one is the main one', async () => {
    await openProduct(NAME);

    await find(owner, 'Nome').fill(NEW_NAME);
    await find(owner, 'Preço (R$)').fill('210,50');
    await clickButton(owner, 'Remover foto 1');
    await choose(owner, 'square');
    await expect.poll(() => findPhotos(owner).count(), PATIENCE).toBe(3);
    await save();

    await expectRow(owner, NEW_NAME, '210,50', 3);
    await expectMainPhoto(owner, NEW_NAME, 'wide');
    await openProduct(NEW_NAME);
    await expectFormPhotos(owner, 'wide', 'tall', 'square');
    const first = owner.getByRole('main').locator('li').first();
    expect(await first.innerText()).toBe('Principal');
  });

  it('PROD-05 leaves with "Cancelar" and nothing changed', async () => {
    await openProduct(NEW_NAME);

    await find(owner, 'Nome').fill('Outro nome');
    await find(owner, 'Preço (R$)').fill('1,00');
    await owner.getByRole('switch', { name: 'À venda na loja' }).click();
    await clickButton(owner, 'Remover foto 1');
    await choose(owner, 'large');
    await expect.poll(() => findPhotos(owner).count(), PATIENCE).toBe(3);
    await clickButton(owner, 'Cancelar');
    await owner.waitForURL((address) => address.pathname === LIST, PATIENCE);

    await openList();
    await expectRow(owner, NEW_NAME, '210,50', 3);
    await openProduct(NEW_NAME);
    await expectFormPhotos(owner, 'wide', 'tall', 'square');
  });

  it('PROD-34 lets the staff turn it off on the list, and the owner sees it off', async () => {
    await openList();
    const staff = await signIn(STAFF.email);
    await openList(staff);

    const saved = staff.waitForResponse((response) => response.url().endsWith('/availability'));
    await findSwitch(staff, NEW_NAME).click();
    expect((await saved).status()).toBe(204);
    await owner.reload();

    await expectRow(owner, NEW_NAME, '210,50', 3, false);
  });

  it('PROD-47 PROD-84 finds without the accent, archives and keeps the row', async () => {
    await openNewProduct('Rosas', '90,00');
    await save();
    await search('buque de tul');
    await expect.poll(() => findRow(owner, 'Rosas').count(), PATIENCE).toBe(0);
    await owner.getByRole('link', { name: `Editar ${NEW_NAME}` }).click();
    await waitForForm(owner);

    await clickButton(owner, 'Arquivar produto');
    await owner.getByRole('alertdialog').getByRole('button', { name: 'Arquivar produto' }).click();
    await owner.waitForURL((address) => address.pathname === LIST, PATIENCE);

    await findRow(owner, 'Rosas').waitFor();
    expect(await findRow(owner, NEW_NAME).count()).toBe(0);
    await search('buque de tul');
    await expect.poll(() => findRow(owner, 'Rosas').count(), PATIENCE).toBe(0);
    expect(await findRow(owner, NEW_NAME).count()).toBe(0);
    const rows = await database.queryAsSuperuser(
      `SELECT archived_at IS NOT NULL AS archived, count(i.id)::int AS photos
       FROM products p JOIN product_images i ON i.product_id = p.id
       WHERE p.name = $1 GROUP BY p.tenant_id, p.id`,
      [NEW_NAME],
    );
    expect(rows).toEqual([{ archived: true, photos: 3 }]);
  });

  it('PROD-14 says which photo failed with the storage down, and sends it when asked again', async () => {
    await openNewProduct('Lírios', '120,00');

    await storage.shutDown();
    await choose(owner, 'wide');
    const failure = owner.getByText(`${PHOTOS.wide.name} não foi enviada.`);
    await failure.waitFor(PATIENCE);
    expect(await findPhotos(owner).count()).toBe(0);
    await storage.startAgain();
    await clickButton(owner, `Tentar de novo ${PHOTOS.wide.name}`);

    await expect.poll(() => findPhotos(owner).count(), PATIENCE).toBe(1);
    expect(await failure.count()).toBe(0);
    await save();
    await expectRow(owner, 'Lírios', '120,00', 1);
    await expectMainPhoto(owner, 'Lírios', 'wide');
  });
});
