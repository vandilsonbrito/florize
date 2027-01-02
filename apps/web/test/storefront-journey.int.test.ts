import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { killProcesses, startProcess } from '../../api/test/processes';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from '../../api/test/seaweedfs';
import { TEST_LINK_TOKEN_SECRET } from '../../api/test/test-env';
import { waitForForm } from './forms';
import { startWeb } from './web-server';

const OWNER = { name: 'Marina Lopes', email: 'marina@exemplo.com' };
const PASSWORD = 'uma senha de teste';
const SLUG = 'casa-jacinta';
const STORE = `/loja/${SLUG}`;
const CART = `${STORE}/carrinho`;
const BOUQUET = 'Buquê do campo';
const CARNATIONS = 'Cravos rosa';
const MESSAGE = 'Parabéns, mãe';
const NEW_MESSAGE = 'Com amor, Rafa';
// The machine of the CI is slow.
const PATIENCE = { timeout: 20_000, interval: 100 };
// Above the patience, so that a failure says what was missing.
const CASE_LIMIT_MS = 90_000;
// The longest side of the two copies that the panel sends of these photos, all of 1,024 px.
const SMALL_SIDE = 480;
const LARGE_SIDE = 1024;

const photo = (name: string) =>
  fileURLToPath(new URL(`../../../docs/design/fotos/${name}.jpg`, import.meta.url));

interface Download {
  /** Whether the small copy was asked for. */
  isSmall: boolean;
}

const SUITE = 'the journey of a customer, with the real api, database and storage';

/** The cases continue one another: the store of the owner and the cart of the customer stay. */
describe(SUITE, { timeout: CASE_LIMIT_MS }, () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: Browser;
  let url: string;
  let owner: Page;
  let customer: Page;
  /** The photos of the store that the customer downloaded. */
  let downloads: Download[] = [];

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
    owner = await openOwner();
    await publishStore();
    await createProduct(BOUQUET, '189,00', ['zinias', 'anemonas']);
    await createProduct(CARNATIONS, '129,00', ['cravos']);
    customer = await openCustomer();
  }, 180_000);

  afterAll(async () => {
    await browser?.close();
    killProcesses();
    await Promise.all([database?.stop(), storage?.stop()]);
  });

  const find = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const clickButton = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).click();

  /** Creates the account by the api, and signs in as a person does. */
  async function openOwner(): Promise<Page> {
    const response = await fetch(`${url}/api/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: url },
      body: JSON.stringify({
        ...OWNER,
        password: PASSWORD,
        storeName: 'Casa Jacinta',
        slug: SLUG,
      }),
    });
    expect(response.status).toBe(201);
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${url}/entrar`);
    await waitForForm(page);
    await find(page, 'E-mail').fill(OWNER.email);
    await find(page, 'Senha').fill(PASSWORD);
    await clickButton(page, 'Entrar');
    await page.waitForURL('**/painel/pedidos');
    return page;
  }

  async function openSettings(): Promise<void> {
    await owner.goto(`${url}/painel/configuracoes`);
    await waitForForm(owner);
  }

  async function publishStore(): Promise<void> {
    await openSettings();
    await find(owner, 'Telefone').fill('41900000210');
    await find(owner, 'Endereço para retirada').fill('Rua das Camélias, 210');
    await clickButton(owner, 'Salvar alterações');
    await owner.getByText('Alterações salvas.').waitFor();
    await togglePublication('Publicar loja', 'Loja publicada');
  }

  async function togglePublication(button: string, result: string): Promise<void> {
    await clickButton(owner, button);
    await owner.getByText(result, { exact: true }).waitFor(PATIENCE);
  }

  async function createProduct(name: string, price: string, photos: string[]): Promise<void> {
    await owner.goto(`${url}/painel/produtos/novo`);
    await waitForForm(owner);
    await find(owner, 'Nome').fill(name);
    await find(owner, 'Preço (R$)').fill(price);
    await owner.locator('input[type=file]').setInputFiles(photos.map(photo));
    // Not `expect.poll`, which only works inside a test, and this is also used before them.
    const sent = owner.getByRole('main').getByRole('img');
    await sent.nth(photos.length - 1).waitFor(PATIENCE);
    await clickButton(owner, 'Salvar produto');
    await owner.waitForURL((address) => address.pathname === '/painel/produtos', PATIENCE);
  }

  /** A phone of someone who has no account. */
  async function openCustomer(storageState?: Awaited<ReturnType<typeof readStorage>>) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      ...(storageState && { storageState }),
    });
    const page = await context.newPage();
    page.on('request', (request) => {
      const address = new URL(request.url());
      if (request.resourceType() !== 'image' || address.origin === url) return;
      if (address.protocol === 'data:') return;
      downloads.push({ isSmall: address.pathname.endsWith('-small') });
    });
    return page;
  }

  const readStorage = () => customer.context().storageState();

  async function visit(path: string): Promise<number> {
    downloads = [];
    const response = await customer.goto(`${url}${path}`);
    return response!.status();
  }

  const findArrangements = () => customer.locator('#arranjos').getByRole('listitem');
  const findArrangement = (name: string) => findArrangements().filter({ hasText: name });
  const readArrangements = async () =>
    (await findArrangements().allInnerTexts()).map((text) => text.replace(/\s+/g, ' '));
  const findItem = (name: string) =>
    customer
      .getByRole('list', { name: 'Itens do carrinho' })
      .getByRole('listitem')
      .filter({ hasText: name });
  const readItem = async (name: string) => (await findItem(name).innerText()).replace(/\s+/g, ' ');
  const findTitle = () => customer.getByRole('heading', { level: 1 });
  const findContinue = () => customer.getByRole('button', { name: 'Escolher entrega e horário' });
  const findAdd = () => customer.getByRole('button', { name: /^Adicionar ao carrinho/ });

  /** The longest side of each photo inside the locator, once all of them arrived. */
  const expectSides = (selector: string, sides: number[]) =>
    expect
      .poll(
        () =>
          customer
            .locator(selector)
            .evaluateAll((images) =>
              (images as HTMLImageElement[]).map((image) =>
                Math.max(image.naturalWidth, image.naturalHeight),
              ),
            ),
        PATIENCE,
      )
      .toEqual(sides);

  /** Opens the cart and waits for the check of prices to end. */
  async function openCart(): Promise<void> {
    expect(await visit(CART)).toBe(200);
    await findTitle().waitFor();
    await customer.getByText('Conferindo os preços').waitFor({ state: 'detached', ...PATIENCE });
  }

  it('VITR-04 VITR-05 lists what the store sells, with the small copy of each photo', async () => {
    expect(await visit(STORE)).toBe(200);

    await findArrangement(CARNATIONS).waitFor();
    expect(await readArrangements()).toEqual([`${CARNATIONS} R$ 129,00`, `${BOUQUET} R$ 189,00`]);
    for (const name of [CARNATIONS, BOUQUET]) {
      await findArrangement(name).scrollIntoViewIfNeeded();
    }
    await expectSides('#arranjos img', [SMALL_SIDE, SMALL_SIDE]);
    expect(downloads).toEqual([{ isSmall: true }, { isSmall: true }]);
  });

  it('VITR-28 adds to the cart from the page of an arrangement, with the large copy', async () => {
    await visit(STORE);
    downloads = [];
    await findArrangement(BOUQUET).getByRole('link').click();
    await findAdd().waitFor();

    await expectSides('main img', [LARGE_SIDE, LARGE_SIDE]);
    expect(downloads.length).toBeGreaterThan(0);
    expect(downloads.filter(({ isSmall }) => isSmall)).toEqual([]);
    await customer.getByRole('button', { name: 'Aumentar' }).click();
    await customer.getByRole('textbox').fill(MESSAGE);
    await findAdd().click();
    await customer.waitForURL(/\/carrinho/);

    await findItem(BOUQUET).waitFor();
    expect(await readItem(BOUQUET)).toContain(`R$ 378,00 Cartão: “${MESSAGE}”`);
    await visit(STORE);
    await findArrangement(CARNATIONS).getByRole('link').click();
    await findAdd().click();
    await customer.waitForURL(/\/carrinho/);
    await expect.poll(() => findTitle().innerText(), PATIENCE).toBe('3 arranjos no carrinho');
  });

  it('VITR-77 edits the card of an item, and keeps one line for it', async () => {
    await openCart();

    await customer.getByRole('link', { name: `Editar cartão de ${BOUQUET}` }).click();
    await expect.poll(() => customer.getByRole('textbox').inputValue(), PATIENCE).toBe(MESSAGE);
    await customer.getByRole('textbox').fill(NEW_MESSAGE);
    await customer.getByRole('button', { name: /^Salvar alterações/ }).click();
    await customer.waitForURL((address) => address.pathname === CART);

    await findItem(BOUQUET).waitFor();
    expect(await readItem(BOUQUET)).toContain(NEW_MESSAGE);
    expect(await findTitle().innerText()).toBe('3 arranjos no carrinho');
  });

  it('VITR-41 keeps the cart after the browser is closed, with the photos of now', async () => {
    const saved = await readStorage();
    await customer.context().close();
    customer = await openCustomer(saved);

    await openCart();

    expect(await findTitle().innerText()).toBe('3 arranjos no carrinho');
    expect(await readItem(BOUQUET)).toContain(NEW_MESSAGE);
    await expectSides('li img', [SMALL_SIDE, SMALL_SIDE]);
    expect(downloads).toEqual([{ isSmall: true }, { isSmall: true }]);
  });

  it('VITR-82 shows the new price after the owner changes it in the panel', async () => {
    await owner.goto(`${url}/painel/produtos`);
    await owner.getByRole('link', { name: `Editar ${BOUQUET}` }).click();
    await waitForForm(owner);
    await find(owner, 'Preço (R$)').fill('199,00');
    await clickButton(owner, 'Salvar produto');
    await owner.waitForURL((address) => address.pathname === '/painel/produtos', PATIENCE);

    await openCart();

    expect(await readItem(BOUQUET)).toContain('O preço mudou: era R$ 189,00 e agora é R$ 199,00.');
    expect(await findContinue().isEnabled()).toBe(true);
  });

  it('VITR-84 VITR-16 marks as unavailable what the owner turns off', async () => {
    await visit(STORE);
    await findArrangement(CARNATIONS).getByRole('link').click();
    await findAdd().waitFor();
    const address = new URL(customer.url()).pathname;
    await owner.goto(`${url}/painel/produtos`);
    const saved = owner.waitForResponse((response) => response.url().endsWith('/availability'));
    await owner.getByRole('switch', { name: `${CARNATIONS} à venda` }).click();
    expect((await saved).status()).toBe(204);

    await openCart();

    expect(await readItem(CARNATIONS)).toContain(
      'Indisponível. Este arranjo não está mais à venda.',
    );
    expect(await findContinue().isDisabled()).toBe(true);
    expect(await visit(address)).toBe(404);
    expect(await findTitle().innerText()).toBe('Arranjo não encontrado');
    await visit(STORE);
    await findArrangement(BOUQUET).waitFor();
    expect(await findArrangements().count()).toBe(1);
  });

  it('VITR-50 answers 404 after the store is unpublished, and keeps the cart', async () => {
    await openSettings();
    await togglePublication('Despublicar loja', 'Loja não publicada');

    expect(await visit(CART)).toBe(404);
    expect(await findTitle().innerText()).toBe('Página não encontrada');
    expect(await visit(STORE)).toBe(404);

    await togglePublication('Publicar loja', 'Loja publicada');
    await openCart();
    expect(await readItem(BOUQUET)).toContain(NEW_MESSAGE);
  });
});
