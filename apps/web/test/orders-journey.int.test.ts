import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { startProcess } from '../../api/test/processes';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from '../../api/test/seaweedfs';
import { TEST_LINK_TOKEN_SECRET } from '../../api/test/test-env';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const SLUG = 'casa-jacinta';
const STORE = `/loja/${SLUG}`;
const BOUQUET = 'Buquê do campo';
const MESSAGE = 'Com carinho, Rafa';
const CEP = '80420000';
const OWNER = { name: 'Marina Lopes', email: 'marina@exemplo.com' };
const PASSWORD = 'uma senha de teste';
const PHOTO = fileURLToPath(new URL('../../../docs/design/fotos/zinias.jpg', import.meta.url));
const TIMEZONE = 'America/Sao_Paulo';
// The narrowest window of the project, the phone of the design and the computer.
const WIDTHS = [320, 390, 1280];
const FOUND = {
  cep: '80420-000',
  logradouro: 'Rua Comendador Araújo',
  bairro: 'Batel',
  localidade: 'Curitiba',
  uf: 'PR',
};

/** Every day of the week but the one of today, so the first time is always the one of tomorrow. */
function weekWithoutToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  const midnight = Date.parse(`${today}T00:00:00Z`);
  const windows = [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => day !== new Date(midnight).getUTCDay())
    .map((day) => ({ weekday: day, startsAt: '14:00', endsAt: '18:00', capacity: 4 }));
  return { tomorrow: new Date(midnight + 86_400_000).toISOString().slice(0, 10), windows };
}

/** The cases continue one another: two purchases, and what the team does with them. */
describe('the journey of an order, with the real api and database', () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: TestBrowser;
  let viaCep: Server;
  let cookie = '';
  /** The panel of the owner, and one of its windows that does not know what changed. */
  let panel: Page;
  let oldList: Page;
  let oldOrder: Page;
  /** The numbers of the delivery and of the pickup. */
  let delivery = '';
  let pickup = '';
  const { tomorrow, windows } = weekWithoutToday();

  beforeAll(async () => {
    viaCep = createServer((_request, response) => response.end(JSON.stringify(FOUND)));
    await new Promise<void>((resolve) => viaCep.listen(0, '127.0.0.1', resolve));
    [database, storage] = await Promise.all([startPostgres(), startSeaweedfs()]);
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const api = startProcess('dist/main.js', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...storage.env,
      ...STORAGE_CREDENTIALS,
      VIACEP_URL: `http://127.0.0.1:${(viaCep.address() as AddressInfo).port}/ws`,
      WEB_ORIGIN: browser.url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    await openStore();
    await signInAndCreateProduct();
    await send('PUT', '/store/publication', { isPublished: true });
  });

  afterAll(async () => {
    // It also ends the api.
    await browser?.stop();
    await Promise.all([database?.stop(), storage?.stop()]);
    viaCep?.close();
  });

  async function send(method: string, path: string, body: object): Promise<Response> {
    const response = await fetch(`${browser.url}/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: browser.url, Cookie: cookie },
      body: JSON.stringify(body),
    });
    expect(response.ok, `${method} ${path} ${response.status}`).toBe(true);
    return response;
  }

  /** A store with one area and a week of times. */
  async function openStore(): Promise<void> {
    const signUp = await send('POST', '/signup', {
      ...OWNER,
      password: PASSWORD,
      storeName: 'Casa Jacinta',
      slug: SLUG,
    });
    cookie = signUp.headers.get('set-cookie')!.split(';')[0]!;
    await send('PUT', '/store/settings', {
      name: 'Casa Jacinta',
      slug: SLUG,
      phone: '41900000210',
      pickupAddress: 'Rua das Camélias, 210',
      timezone: TIMEZONE,
      maxAdvanceDays: 30,
    });
    await send('POST', '/store/areas', {
      id: randomUUID(),
      name: 'Batel',
      cepStart: CEP,
      cepEnd: '80440999',
      feeCents: 1800,
    });
    await send('PUT', '/store/schedule', { minLeadHours: 2, windows });
  }

  /** In the panel, as the owner does: an arrangement is only on sale with a photo. */
  async function signInAndCreateProduct(): Promise<void> {
    panel = await browser.openPage({ path: '/entrar' });
    const find = (label: string) => panel.getByLabel(label, { exact: true });
    await waitForForm(panel);
    await find('E-mail').fill(OWNER.email);
    await find('Senha').fill(PASSWORD);
    await panel.getByRole('button', { name: 'Entrar', exact: true }).click();
    await panel.waitForURL('**/painel/pedidos');
    await panel.goto(`${browser.url}/painel/produtos/novo`);
    await waitForForm(panel);
    await find('Nome').fill(BOUQUET);
    await find('Preço (R$)').fill('189,00');
    await panel.locator('input[type=file]').setInputFiles(PHOTO);
    await panel.getByRole('main').getByRole('img').waitFor();
    await panel.getByRole('button', { name: 'Salvar produto' }).click();
    await panel.waitForURL((address) => address.pathname === '/painel/produtos');
  }

  const findButton = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });
  // The space that the price has is one that does not break.
  const readMain = async (page: Page) =>
    (await page.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\s+/g, ' ');
  const waitForText = (page: Page, text: string) =>
    expect.poll(() => readMain(page), { timeout: 10_000 }).toContain(text);
  const findRow = (page: Page, code: string) =>
    page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: code }) });
  const findInRow = (page: Page, code: string, name: string) =>
    findRow(page, code).getByRole('button', { name, exact: true });

  /** Checks the screen as it stands, in each width, and leaves the window as it was. */
  async function expectUsableInEveryWidth(page: Page, state: string): Promise<void> {
    const size = page.viewportSize()!;
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: size.height });
      await expectUsable(page, `${state} at ${width} px`);
    }
    await page.setViewportSize(size);
  }

  /** From the store to the confirmed order, with one bouquet. */
  async function buy(method: 'delivery' | 'pickup'): Promise<Page> {
    const page = await browser.openPage({ path: STORE, width: 390 });
    const find = (label: string) => page.getByLabel(label, { exact: true });
    await page.getByRole('link', { name: new RegExp(BOUQUET) }).click();
    await page.getByRole('textbox').fill(MESSAGE);
    await findButton(page, /^Adicionar ao carrinho/).click();
    await findButton(page, 'Escolher entrega e horário').click();
    if (method === 'delivery') {
      await find('CEP de quem vai receber').fill(CEP);
      await waitForText(page, 'Entrega por R$ 18,00.');
    } else {
      await findButton(page, 'Retirada').click();
    }
    await page.getByRole('link', { name: 'Usar este horário' }).click();
    await page.waitForURL(`${browser.url}${STORE}/dados`);
    await find('Nome completo').fill('Rafael Nogueira');
    await find('E-mail').fill('rafael@exemplo.com');
    await find('Celular com DDD').fill('41900000142');
    if (method === 'delivery') {
      await find('Nome de quem recebe').fill('Célia Nogueira');
      await find('Número').fill('85');
    } else {
      await find('Nome de quem retira').fill('Marcos Tanaka');
    }
    await findButton(page, 'Pagar com Pix').click();
    await page.waitForURL(`**${STORE}/pagamento/*`);
    await findButton(page, 'Simular pagamento aprovado').click();
    await page.getByRole('heading', { name: 'Seu pedido está confirmado' }).waitFor();
    return page;
  }

  async function expectEmptyCart(page: Page): Promise<void> {
    await page.goto(`${browser.url}${STORE}/carrinho`);
    await page.getByRole('heading', { name: 'Seu carrinho está vazio' }).waitFor();
    await page.context().close();
  }

  const readOrders = () =>
    database.queryAsSuperuser<{ code: string; status: string }>(
      'SELECT code::text, status FROM orders ORDER BY code',
    );

  it('PEDI-106 PEDI-113 buys a delivery and a pickup, approves both and empties the cart', async () => {
    const first = await buy('delivery');
    await expectUsableInEveryWidth(first, 'confirmed page');
    await expectEmptyCart(first);
    await expectEmptyCart(await buy('pickup'));

    const orders = await readOrders();
    expect(orders).toMatchObject([{ status: 'confirmed' }, { status: 'confirmed' }]);
    [delivery, pickup] = orders.map(({ code }) => code) as [string, string];
  });

  it('PEDI-01 PEDI-03 lists both on the date of their time', async () => {
    await panel.goto(`${browser.url}/painel/pedidos?data=${tomorrow}`);
    await findRow(panel, delivery).waitFor();

    const text = await readMain(panel);
    expect(text).toContain('2 arranjos para preparar');
    expect(text).toContain('2 de 4 vagas ocupadas');
    expect(await readRowText(delivery)).toContain('Célia Nogueira Entrega, Batel');
    expect(await readRowText(pickup)).toContain('Marcos Tanaka Retirada');
    await expectUsableInEveryWidth(panel, 'list');
  });

  const readRowText = async (code: string) =>
    (await findRow(panel, code).innerText()).replace(/\s+/g, ' ');

  it('PEDI-34 PEDI-50 tells an old window that the order already changed', async () => {
    const storageState = await panel.context().storageState();
    const path = `/painel/pedidos?data=${tomorrow}`;
    oldList = await browser.openPage({ storageState, path });
    await findRow(oldList, delivery).waitFor();
    oldOrder = await browser.openPage({ storageState, path });
    await oldOrder.getByRole('link', { name: pickup, exact: true }).click();
    await oldOrder.getByRole('heading', { name: `Pedido ${pickup}` }).waitFor();

    for (const code of [delivery, pickup]) {
      await findInRow(panel, code, 'Iniciar preparo').click();
      await findRow(panel, code).getByText('Em preparo', { exact: true }).waitFor();
    }

    await findInRow(oldList, delivery, 'Iniciar preparo').click();
    await waitForText(oldList, `Pedido ${delivery}: Marina já iniciou este preparo`);
    await findInRow(oldList, delivery, 'Marcar pronto').waitFor();
    await expectUsableInEveryWidth(oldList, 'list with the notice');

    await findButton(oldOrder, 'Iniciar preparo').click();
    await waitForText(oldOrder, 'Marina já iniciou este preparo');
    await findButton(oldOrder, 'Marcar como pronto').waitFor();
    await expectUsableInEveryWidth(oldOrder, 'order with the notice');

    await Promise.all([oldList.context().close(), oldOrder.context().close()]);
  });

  it('PEDI-35 PEDI-36 PEDI-38 takes the delivery to completed by the list', async () => {
    for (const [label, badge] of [
      ['Marcar pronto', 'Pronto'],
      ['Marcar saída', 'Saiu para entrega'],
      ['Concluir', 'Concluído'],
    ] as const) {
      await findInRow(panel, delivery, label).click();
      await findRow(panel, delivery).getByText(badge, { exact: true }).waitFor();
    }

    expect(await findRow(panel, delivery).getByRole('button').count()).toBe(0);
  });

  it('PEDI-35 PEDI-37 takes the pickup to completed by its page', async () => {
    await panel.getByRole('link', { name: pickup, exact: true }).click();
    await panel.getByRole('heading', { name: `Pedido ${pickup}` }).waitFor();
    await findButton(panel, 'Marcar como pronto').click();
    await findButton(panel, 'Concluir pedido').click();

    await waitForText(panel, 'Pedido concluído');
    expect(await findButton(panel, 'Concluir pedido').count()).toBe(0);
    expect(await readOrders()).toMatchObject([{ status: 'completed' }, { status: 'completed' }]);
  });

  it('PEDI-28 PEDI-41 shows in the history who moved each order', async () => {
    const readHistory = async () => {
      const history = panel.getByRole('main').locator('section', {
        has: panel.getByRole('heading', { level: 2, name: 'Histórico' }),
      });
      return (await history.getByRole('listitem').allInnerTexts()).map((entry) =>
        entry.replace(/\s+/g, ' '),
      );
    };
    const byMarina = (title: string) =>
      expect.stringMatching(new RegExp(`^${title} .+, por Marina Lopes$`));
    const born = [
      // The system approved it, so no name follows the moment.
      expect.stringMatching(/^Pagamento confirmado [^,]+, \d+ de \p{L}+, \d+h\d*$/u),
      expect.stringMatching(/^Horário reservado por 20 minutos /),
      expect.stringMatching(/^Pedido criado .+, pela loja online$/),
    ];

    await panel.reload();
    expect(await readHistory()).toEqual([
      byMarina('Pedido concluído'),
      byMarina('Pedido pronto'),
      byMarina('Preparo iniciado'),
      ...born,
    ]);
    // The photo of the product comes from the storage.
    await expect
      .poll(() =>
        panel
          .getByRole('main')
          .getByRole('listitem')
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.naturalWidth),
      )
      .toBeGreaterThan(0);
    await expectUsableInEveryWidth(panel, 'order');

    await panel.goto(`${browser.url}/painel/pedidos?data=${tomorrow}`);
    await panel.getByRole('link', { name: delivery, exact: true }).click();
    await panel.getByRole('heading', { name: `Pedido ${delivery}` }).waitFor();
    expect(await readHistory()).toEqual([
      byMarina('Pedido concluído'),
      byMarina('Saiu para entrega'),
      byMarina('Pedido pronto'),
      byMarina('Preparo iniciado'),
      ...born,
    ]);
    await expectUsableInEveryWidth(panel, 'order of a delivery');
  });

  it('PEDI-17 shows a date without orders, with the free vacancies', async () => {
    // A week after tomorrow: a date that has a time and nothing bought.
    const empty = new Date(Date.parse(tomorrow) + 7 * 86_400_000).toISOString().slice(0, 10);
    await panel.goto(`${browser.url}/painel/pedidos?data=${empty}`);

    await waitForText(panel, 'Há 4 vagas abertas neste dia.');
    await expectUsableInEveryWidth(panel, 'empty day');
  });
});
