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
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const SLUG = 'casa-jacinta';
const STORE = `/loja/${SLUG}`;
const BOUQUET = 'Buquê do campo';
const CEP = '80420000';
const OWNER = { name: 'Marina Lopes', email: 'marina@exemplo.com' };
const PASSWORD = 'uma senha de teste';
const PHOTO = fileURLToPath(new URL('../../../docs/design/fotos/zinias.jpg', import.meta.url));
const TIMEZONE = 'America/Sao_Paulo';
const FOUND = {
  cep: '80420-000',
  logradouro: 'Rua Comendador Araújo',
  bairro: 'Batel',
  localidade: 'Curitiba',
  uf: 'PR',
};
const EXPIRED = 'Sua reserva de 20 minutos terminou';

/**
 * Every day of the week but the one of today, so the first time is always the one of tomorrow.
 * Each time takes the two bouquets of one purchase.
 */
function weekWithoutToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  const midnight = Date.parse(`${today}T00:00:00Z`);
  const after = (days: number) => new Date(midnight + days * 86_400_000).toISOString().slice(0, 10);
  const windows = [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => day !== new Date(midnight).getUTCDay())
    .map((day) => ({ weekday: day, startsAt: '14:00', endsAt: '18:00', capacity: 2 }));
  return { tomorrow: after(1), dayAfter: after(2), windows };
}

/** The cases continue one another: two customers want the same time. */
describe('the journey of a purchase, with the real api, worker and database', () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: TestBrowser;
  let viaCep: Server;
  let cookie = '';
  /** Buys first, and does not pay. */
  let first: Page;
  /** Chooses the same time, and pays after it is taken. */
  let second: Page;
  let payment = '';
  const { tomorrow, dayAfter, windows } = weekWithoutToday();

  beforeAll(async () => {
    viaCep = createServer((_request, response) => response.end(JSON.stringify(FOUND)));
    await new Promise<void>((resolve) => viaCep.listen(0, '127.0.0.1', resolve));
    [database, storage] = await Promise.all([startPostgres(), startSeaweedfs()]);
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const env = {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
    };
    const api = startProcess('dist/main.js', {
      ...env,
      ...storage.env,
      ...STORAGE_CREDENTIALS,
      VIACEP_URL: `http://127.0.0.1:${(viaCep.address() as AddressInfo).port}/ws`,
      WEB_ORIGIN: browser.url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    // No task of this journey sends an e-mail.
    startProcess('dist/worker.js', {
      ...env,
      SMTP_URL: 'smtp://localhost:1',
      EMAIL_FROM: 'nao-responda@florize.local',
    });
    await openStore();
    await createProduct();
    await send('PUT', '/store/publication', { isPublished: true });
  });

  afterAll(async () => {
    // It also ends the api and the worker.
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
  async function createProduct(): Promise<void> {
    const page = await browser.openPage({ path: '/entrar' });
    const find = (label: string) => page.getByLabel(label, { exact: true });
    await waitForForm(page);
    await find('E-mail').fill(OWNER.email);
    await find('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/painel/pedidos');
    await page.goto(`${browser.url}/painel/produtos/novo`);
    await waitForForm(page);
    await find('Nome').fill(BOUQUET);
    await find('Preço (R$)').fill('189,00');
    await page.locator('input[type=file]').setInputFiles(PHOTO);
    await page.getByRole('main').getByRole('img').waitFor();
    await page.getByRole('button', { name: 'Salvar produto' }).click();
    await page.waitForURL((address) => address.pathname === '/painel/produtos');
    await page.context().close();
  }

  const findButton = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });
  const findUse = (page: Page) => page.getByRole('link', { name: 'Usar este horário' });
  // The space that the price has is one that does not break.
  const readMain = async (page: Page) =>
    (await page.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const waitForText = (page: Page, text: string) =>
    expect.poll(() => readMain(page)).toContain(text);
  const waitForPayment = (page: Page) => page.waitForURL(`**${STORE}/pagamento/*`);
  const readOrders = () =>
    database.queryAsSuperuser<{ id: string; status: string }>(
      'SELECT id, status FROM orders ORDER BY code',
    );
  const readReserved = () =>
    database.queryAsSuperuser<{ date: string; reserved: number }>(
      `SELECT slot_date::text AS date, reserved_units AS reserved
       FROM capacity_slots ORDER BY slot_date`,
    );

  /** From the store to the step of the data, with two bouquets and everything typed. */
  async function fillPurchase(): Promise<Page> {
    const page = await browser.openPage({ path: STORE, width: 390 });
    const find = (label: string) => page.getByLabel(label, { exact: true });
    await page.getByRole('link', { name: new RegExp(BOUQUET) }).click();
    await findButton(page, 'Aumentar').click();
    await findButton(page, /^Adicionar ao carrinho/).click();
    await findButton(page, 'Escolher entrega e horário').click();
    await waitForText(page, '2 vagas, selecionado');
    await find('CEP de quem vai receber').fill(CEP);
    await waitForText(page, 'Entrega por R$ 18,00.');
    await findUse(page).click();
    await page.waitForURL(`${browser.url}${STORE}/dados`);
    await find('Nome completo').fill('Rafael Nogueira');
    await find('E-mail').fill('rafael@exemplo.com');
    await find('Celular com DDD').fill('41900000142');
    await find('Nome de quem recebe').fill('Célia Nogueira');
    await find('Número').fill('85');
    return page;
  }

  it('CHEC-13 CHEC-37 buys and arrives at the page of payment, which holds the time', async () => {
    second = await fillPurchase();
    first = await fillPurchase();

    await findButton(first, 'Pagar com Pix').click();
    await waitForPayment(first);
    payment = first.url();

    await waitForText(first, 'Aguardando o pagamento');
    await waitForText(first, 'R$ 396,00');
    await waitForText(first, 'Pagamento simulado. Nada será cobrado.');
    // 20 minutes of reservation, 5 kept after the page, and whole minutes only.
    expect(await first.getByRole('timer').innerText()).toMatch(/1[34]:\d\d/);
    expect(await readOrders()).toMatchObject([{ status: 'pending_payment' }]);
    expect(await readReserved()).toEqual([{ date: tomorrow, reserved: 2 }]);
  });

  it('CHEC-91 CHEC-102 goes to the same order after going back and paying again', async () => {
    await first.goBack();
    await first.waitForURL(`${browser.url}${STORE}/dados`);

    await findButton(first, 'Pagar com Pix').click();
    await waitForPayment(first);

    expect(first.url()).toBe(payment);
    expect(await readOrders()).toHaveLength(1);
    expect(await readReserved()).toEqual([{ date: tomorrow, reserved: 2 }]);
  });

  it('CHEC-48 CHEC-49 marks the next time for who paid after the time was taken', async () => {
    await findButton(second, 'Pagar com Pix').click();

    await waitForText(second, 'Este horário acabou de ser preenchido');
    await expect
      .poll(() => readMain(second))
      .toMatch(/Já marcamos o próximo com vaga, .+, das 14h às 18h\./);
    await waitForText(second, '2 vagas, selecionado');
    expect(await readOrders()).toHaveLength(1);
  });

  it('CHEC-51 CHEC-52 CHEC-91 buys the new time with what was typed', async () => {
    await findUse(second).click();
    await second.waitForURL(`${browser.url}${STORE}/dados`);
    expect(await second.getByLabel('Nome de quem recebe').inputValue()).toBe('Célia Nogueira');

    await findButton(second, 'Pagar com Pix').click();
    await waitForPayment(second);

    expect(second.url()).not.toBe(payment);
    expect(await readOrders()).toHaveLength(2);
    expect(await readReserved()).toEqual([
      { date: tomorrow, reserved: 2 },
      { date: dayAfter, reserved: 2 },
    ]);
  });

  it('CHEC-53 CHEC-62 expires the order whose time ended and gives its places back', async () => {
    const [order] = await readOrders();
    // As if its 20 minutes had passed.
    await database.queryAsSuperuser('UPDATE orders SET reservation_ends_at = now() WHERE id = $1', [
      order!.id,
    ]);
    await database.queryAsSuperuser(
      'UPDATE outbox_messages SET available_at = now() WHERE record_id = $1',
      [order!.id],
    );

    // The page asks again every 10 seconds.
    await first.getByRole('heading', { name: EXPIRED }).waitFor({ timeout: 25_000 });

    await waitForText(first, 'Seu carrinho e os dados de entrega continuam salvos.');
    expect(await readOrders()).toMatchObject([
      { status: 'expired' },
      { status: 'pending_payment' },
    ]);
    expect(await readReserved()).toEqual([
      { date: tomorrow, reserved: 0 },
      { date: dayAfter, reserved: 2 },
    ]);
  });

  it('CHEC-64 CHEC-91 chooses the freed time again, with the cart kept', async () => {
    await first.getByRole('link', { name: 'Escolher horário de novo' }).click();
    await first.waitForURL(`${browser.url}${STORE}/horario`);

    await waitForText(first, 'Seus 2 arranjos ocupam 2 vagas.');
    // The day chosen is the freed one again.
    const day = new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(tomorrow));
    await waitForText(first, `, ${day}\nSeus 2 arranjos`);
    await waitForText(first, '2 vagas, selecionado');
    // What was typed is still there after the order expired.
    await findUse(first).click();
    await first.waitForURL(`${browser.url}${STORE}/dados`);
    expect(await first.getByLabel('Nome de quem recebe').inputValue()).toBe('Célia Nogueira');
  });
});
