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
import { formatDate } from '../src/lib/date-texts';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const SLUG = 'casa-jacinta';
const STORE = `/loja/${SLUG}`;
const BOUQUET = 'Buquê do campo';
const CEP = '80420000';
const AREA_ID = randomUUID();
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
const AVAILABILITY = `/api/v1/stores/${SLUG}/availability?quantity=2`;

/** Every day of the week but the one of today, so the first time is always the one of tomorrow. */
function weekWithoutToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000);
  const windows = [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => day !== weekday)
    .map((day) => ({ weekday: day, startsAt: '14:00', endsAt: '18:00', capacity: 10 }));
  return { tomorrow: tomorrow.toISOString().slice(0, 10), windows };
}

/** The cases continue one another: the cart and the choice of the customer stay. */
describe('the journey of choosing a time, with the real api and database', () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: TestBrowser;
  let viaCep: Server;
  let isViaCepDown = false;
  let asked: string[] = [];
  let cookie = '';
  let customer: Page;
  const { tomorrow, windows } = weekWithoutToday();
  const NEXT = `Próxima vaga: ${formatDate(tomorrow)}, das 14h às 18h`;

  beforeAll(async () => {
    viaCep = createServer((request, response) => {
      asked.push(request.url!);
      response.writeHead(isViaCepDown ? 500 : 200).end(JSON.stringify(FOUND));
    });
    await new Promise<void>((resolve) => viaCep.listen(0, '127.0.0.1', resolve));
    [database, storage] = await Promise.all([startPostgres(), startSeaweedfs()]);
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const api = startProcess('dist/main.js', {
      ...storage.env,
      ...STORAGE_CREDENTIALS,
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      VIACEP_URL: `http://127.0.0.1:${(viaCep.address() as AddressInfo).port}/ws`,
      WEB_ORIGIN: browser.url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    await openStore();
    await createProduct();
    await send('PUT', '/store/publication', { isPublished: true });
    customer = await browser.openPage({ path: STORE, width: 390 });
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

  /** A store with pickup, one area and a week of times. */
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
      id: AREA_ID,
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

  const findButton = (name: string | RegExp) => customer.getByRole('button', { name, exact: true });
  const findCep = () => customer.getByLabel('CEP de quem vai receber');
  // The space that the price has is one that does not break.
  const readMain = async () =>
    (await customer.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const waitForText = (text: string) => expect.poll(readMain).toContain(text);
  const readAvailability = async () => (await fetch(`${browser.url}${AVAILABILITY}`)).json();
  const countReservations = async () =>
    database.query<{ reserved: string }>(
      'florize_migrator',
      'SELECT COALESCE(SUM(reserved_units), 0) AS reserved FROM capacity_slots',
    );
  const readChoice = async () =>
    JSON.parse(
      (await customer.evaluate(() =>
        sessionStorage.getItem(Object.keys(sessionStorage).find((key) => /time-choice/.test(key))!),
      ))!,
    ) as Record<string, unknown>;

  it('HORA-45 shows the next time of the store, from what the api keeps', async () => {
    const next = customer.getByText('Próxima vaga');

    await next.waitFor();

    expect((await next.locator('..').innerText()).replace(/\s+/g, ' ')).toContain(NEXT);
  });

  it('HORA-01 opens the step from the cart, for the arrangements in it', async () => {
    await customer.getByRole('link', { name: new RegExp(BOUQUET) }).click();
    await customer.getByRole('button', { name: 'Aumentar' }).click();
    await findButton(/^Adicionar ao carrinho/).click();
    await findButton('Escolher entrega e horário').click();

    await customer.getByRole('heading', { name: 'Que dia?' }).waitFor();
    await waitForText('Seus 2 arranjos ocupam 2 vagas.');
    await waitForText('14h às 18h\n10 vagas, selecionado');
  });

  it('HORA-17 adds the fee of the area, with the address that ViaCEP suggests', async () => {
    await findCep().fill(CEP);

    await waitForText('Batel, Curitiba. Entrega por R$ 18,00.');
    await waitForText('Entrega, total\nR$ 396,00');
    expect(asked).toEqual([`/ws/${CEP}/json/`]);
  });

  it('HORA-35 HORA-36 goes on with the choice and takes no vacancy', async () => {
    const before = await readAvailability();

    await customer.getByRole('link', { name: 'Usar este horário' }).click();
    await customer.waitForURL(`${browser.url}${STORE}/dados`);

    expect(await readChoice()).toMatchObject({
      method: 'delivery',
      cep: CEP,
      feeCents: 1800,
      address: { street: FOUND.logradouro, neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
      date: tomorrow,
      windowId: (before as { firstAvailable: { windowId: string } }).firstAvailable.windowId,
    });
    expect(await readAvailability()).toEqual(before);
    expect(await countReservations()).toEqual([{ reserved: '0' }]);
  });

  it('HORA-27 charges the same fee and total with ViaCEP out', async () => {
    isViaCepDown = true;
    asked = [];
    await customer.goto(`${browser.url}${STORE}/horario`);

    // The CEP was kept, so the step asks for it again.
    await waitForText('Entrega por R$ 18,00.');
    await waitForText('Entrega, total\nR$ 396,00');
    await expect.poll(() => asked).toEqual([`/ws/${CEP}/json/`]);
    expect(await readMain()).not.toContain('Curitiba');

    await customer.getByRole('link', { name: 'Usar este horário' }).click();
    await customer.waitForURL(`${browser.url}${STORE}/dados`);
    expect(await readChoice()).toMatchObject({ feeCents: 1800, address: null });
  });

  it('HORA-23 offers only pickup after the store turns its only area off', async () => {
    await send('PUT', `/store/areas/${AREA_ID}/active`, { isActive: false });

    await customer.goto(`${browser.url}${STORE}/horario`);

    await waitForText('Rua das Camélias, 210. Sem taxa.');
    await waitForText('Retirada na loja, total\nR$ 378,00');
    expect(await findButton('Entrega').count()).toBe(0);
    expect(await findCep().count()).toBe(0);
  });
});
