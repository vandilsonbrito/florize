import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { startMailpit, type ReceivedEmail, type TestMailpit } from '../../api/test/mailpit';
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
const BUYER = 'rafael@exemplo.com';
const PASSWORD = 'uma senha de teste';
const PHOTO = fileURLToPath(new URL('../../../docs/design/fotos/zinias.jpg', import.meta.url));
const TIMEZONE = 'America/Sao_Paulo';
// The narrowest window of the project, the phone of the design and the computer.
const WIDTHS = [320, 390, 1280];
const WHEN = /, \d+ de \p{L}+, entre 14h e 18h\./u;
const FOUND = {
  cep: '80420-000',
  logradouro: 'Rua Comendador Araújo',
  bairro: 'Batel',
  localidade: 'Curitiba',
  uf: 'PR',
};

type Method = 'delivery' | 'pickup';

/** Every day of the week but the one of today, so the first time is always the one of tomorrow. */
function weekWithoutToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  const midnight = Date.parse(`${today}T00:00:00Z`);
  const windows = [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => day !== new Date(midnight).getUTCDay())
    .map((day) => ({ weekday: day, startsAt: '14:00', endsAt: '18:00', capacity: 4 }));
  return { tomorrow: new Date(midnight + 86_400_000).toISOString().slice(0, 10), windows };
}

/** The cases continue one another: two purchases, followed by the link of their e-mails. */
describe('an order followed by its link, with the real api, worker, database and SMTP', () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let mailpit: TestMailpit;
  let browser: TestBrowser;
  let viaCep: Server;
  let cookie = '';
  /** The orders of tomorrow, in the panel of the owner. */
  let panel: Page;
  const orders = {} as Record<Method, { code: string; page: Page }>;
  const { tomorrow, windows } = weekWithoutToday();

  beforeAll(async () => {
    viaCep = createServer((_request, response) => response.end(JSON.stringify(FOUND)));
    await new Promise<void>((resolve) => viaCep.listen(0, '127.0.0.1', resolve));
    [database, storage, mailpit] = await Promise.all([
      startPostgres(),
      startSeaweedfs(),
      startMailpit(),
    ]);
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const env = {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: browser.url,
    };
    const api = startProcess('dist/main.js', {
      ...env,
      ...storage.env,
      ...STORAGE_CREDENTIALS,
      VIACEP_URL: `http://127.0.0.1:${(viaCep.address() as AddressInfo).port}/ws`,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    startProcess('dist/worker.js', {
      ...env,
      SMTP_URL: mailpit.smtpUrl,
      EMAIL_FROM: 'nao-responda@florize.local',
    });
    await openStore();
    await signInAndCreateProduct();
    await send('PUT', '/store/publication', { isPublished: true });
  });

  afterAll(async () => {
    // It also ends the api and the worker.
    await browser?.stop();
    await Promise.all([database?.stop(), storage?.stop(), mailpit?.stop()]);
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
  const readStep = async (page: Page) =>
    (await page.locator('[aria-current="step"]').innerText()).replace(/\s+/g, ' ');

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
  async function buy(method: Method): Promise<Page> {
    const page = await browser.openPage({ path: STORE, width: 390 });
    const find = (label: string) => page.getByLabel(label, { exact: true });
    await page.getByRole('link', { name: new RegExp(BOUQUET) }).click();
    await page.getByRole('textbox').fill(MESSAGE);
    await findButton(page, /^Adicionar ao carrinho/).click();
    await findButton(page, 'Escolher entrega e horário').click();
    if (method === 'delivery') {
      await find('CEP de quem vai receber').fill(CEP);
      await expect.poll(() => readMain(page)).toContain('Entrega por R$ 18,00.');
    } else {
      await findButton(page, 'Retirada').click();
    }
    await page.getByRole('link', { name: 'Usar este horário' }).click();
    await page.waitForURL(`${browser.url}${STORE}/dados`);
    await find('Nome completo').fill('Rafael Nogueira');
    await find('E-mail').fill(BUYER);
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
    await page.getByRole('heading', { name: /estão garantidas/ }).waitFor();
    return page;
  }

  /** The e-mails received, once there are as many as expected. */
  async function waitForEmails(count: number): Promise<ReceivedEmail[]> {
    await expect.poll(async () => (await mailpit.emails()).length, { timeout: 20_000 }).toBe(count);
    return mailpit.emails();
  }

  const readLink = ({ text }: ReceivedEmail): string => {
    const link = text.match(new RegExp(`${browser.url}/pedido/[\\w-]{43}`))?.[0];
    expect(link, text).toBeDefined();
    return link!;
  };

  const readStatus = async (code: string) => {
    const [order] = await database.queryAsSuperuser<{ status: string }>(
      'SELECT status FROM orders WHERE code = $1',
      [code],
    );
    return order!.status;
  };

  it('ACOM-26 ACOM-50 buys, receives the e-mail and opens the link that is inside it', async () => {
    for (const [index, method] of (['delivery', 'pickup'] as const).entries()) {
      const confirmed = await buy(method);
      await expectUsableInEveryWidth(confirmed, `confirmed page of a ${method}`);
      const email = (await waitForEmails(index + 1))[index]!;
      const code = email.subject.match(/^Pedido (\d+) confirmado na Casa Jacinta$/)![1]!;
      const link = readLink(email);
      expect(email.to).toEqual([BUYER]);

      await confirmed.getByRole('link', { name: 'Acompanhar pedido' }).click();
      await confirmed.waitForURL(link);
      await confirmed.context().close();

      const page = await browser.openPage({ path: new URL(link).pathname, width: 390 });
      await page.getByRole('heading', { name: 'Seu pedido está confirmado' }).waitFor();
      expect(await readMain(page)).toContain(`Pedido ${code}`);
      orders[method] = { code, page };
    }
  });

  /** Moves the order by the panel, and loads its page again. */
  async function advance(method: Method, button: string, status: string): Promise<Page> {
    const { code, page } = orders[method];
    await panel.goto(`${browser.url}/painel/pedidos?data=${tomorrow}`);
    await panel
      .getByRole('row')
      .filter({ has: panel.getByRole('rowheader', { name: code }) })
      .getByRole('button', { name: button, exact: true })
      .click();
    await expect.poll(() => readStatus(code)).toBe(status);
    await page.reload();
    return page;
  }

  async function expectSituation(
    page: Page,
    expected: { title: string; step: string; texts: (string | RegExp)[] },
  ): Promise<void> {
    await page.getByRole('heading', { level: 1, name: expected.title, exact: true }).waitFor();
    expect(await readStep(page)).toContain(expected.step);
    const main = await readMain(page);
    for (const text of expected.texts) expect(main).toMatch(text);
    await expectUsableInEveryWidth(page, expected.title);
  }

  const CHANGE = 'Algo mudou? Fale com a loja antes de sair para entrega.';

  it('ACOM-55 follows the delivery to the end, with one more e-mail when it leaves', async () => {
    const { page } = orders.delivery;
    await expectSituation(page, {
      title: 'Seu pedido está confirmado',
      step: 'Pagamento confirmado',
      texts: [/A entrega chega /, WHEN, CHANGE],
    });

    await advance('delivery', 'Iniciar preparo', 'in_preparation');
    await expectSituation(page, {
      title: 'Estamos montando seus arranjos',
      step: 'Em preparo',
      texts: [/A entrega sai para chegar /, WHEN, CHANGE],
    });

    await advance('delivery', 'Marcar pronto', 'ready');
    await expectSituation(page, {
      title: 'Seus arranjos estão prontos',
      step: 'Pronto',
      texts: [/A entrega sai para chegar /, WHEN, CHANGE],
    });
    expect(await mailpit.emails()).toHaveLength(2);

    await advance('delivery', 'Marcar saída', 'out_for_delivery');
    await expectSituation(page, {
      title: 'Suas flores saíram para entrega',
      step: 'Saiu para entrega',
      texts: [/A entrega chega /, WHEN],
    });
    expect(await readMain(page)).not.toContain(CHANGE);
    const dispatched = (await waitForEmails(3))[2]!;
    expect(dispatched.subject).toBe(`Seu pedido ${orders.delivery.code} saiu para entrega`);
    expect(dispatched.to).toEqual([BUYER]);
    expect(readLink(dispatched)).toBe(page.url());

    await advance('delivery', 'Concluir', 'completed');
    await expectSituation(page, {
      title: 'Seu pedido foi entregue',
      step: 'Entregue',
      texts: ['Obrigado por comprar na Casa Jacinta.', /Entrega de /],
    });
    expect(await readMain(page)).not.toContain(CHANGE);
  });

  it('ACOM-04 follows the pickup to the end, with no other e-mail', async () => {
    const { page } = orders.pickup;
    const address = 'Retirada: Rua das Camélias, 210';
    await expectSituation(page, {
      title: 'Seu pedido está confirmado',
      step: 'Pagamento confirmado',
      texts: [/Retire /, WHEN, address],
    });

    await advance('pickup', 'Iniciar preparo', 'in_preparation');
    await expectSituation(page, {
      title: 'Estamos montando seus arranjos',
      step: 'Em preparo',
      texts: [/Retire /, WHEN, address],
    });

    await advance('pickup', 'Marcar pronto', 'ready');
    await expectSituation(page, {
      title: 'Seus arranjos estão prontos para retirar',
      step: 'Pronto para retirar',
      texts: [/Retire /, WHEN, address],
    });

    await advance('pickup', 'Entregar', 'completed');
    await expectSituation(page, {
      title: 'Seu pedido foi retirado',
      step: 'Retirado',
      texts: ['Obrigado por comprar na Casa Jacinta.', /Retirada de /],
    });
    expect(await readMain(page)).not.toContain(CHANGE);

    // Every task of an e-mail is done, so no other one is on its way.
    expect(
      await database.queryAsSuperuser(
        `SELECT type, processed_at IS NOT NULL AS done FROM outbox_messages
         WHERE type LIKE 'order.%email' ORDER BY type`,
      ),
    ).toEqual([
      { type: 'order.confirmed_email', done: true },
      { type: 'order.confirmed_email', done: true },
      { type: 'order.dispatched_email', done: true },
    ]);
    expect(await mailpit.emails()).toHaveLength(3);
  });

  it('ACOM-14 answers 404 for a link with one character changed', async () => {
    const { page } = orders.delivery;
    const link = page.url();
    // In the middle: the last character of a token does not use all of its bits.
    const at = link.length - 20;
    const other = link[at] === 'a' ? 'b' : 'a';

    const response = await page.goto(link.slice(0, at) + other + link.slice(at + 1));

    expect(response!.status()).toBe(404);
    const text = await page.locator('body').innerText();
    expect(text).not.toContain('Casa Jacinta');
    expect(text).not.toContain(orders.delivery.code);
  });
});
