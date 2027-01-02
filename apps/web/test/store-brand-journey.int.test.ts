import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from 'playwright';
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

const CEP = '80420000';
const PASSWORD = 'uma senha de teste';
const PHOTO = fileURLToPath(new URL('../../../docs/design/fotos/zinias.jpg', import.meta.url));
const TIMEZONE = 'America/Sao_Paulo';
const BOUQUET = 'Buquê do campo';
const FOUND = {
  cep: '80420-000',
  logradouro: 'Rua Comendador Araújo',
  bairro: 'Batel',
  localidade: 'Curitiba',
  uf: 'PR',
};
// Both sides of the break in two columns, and the narrowest and widest windows of the spec.
const WIDTHS = [320, 390, 899, 900, 1280, 1920];
const AXE_WIDTHS = [320, 390, 1280];
// The pinks of Florize, which no screen of a customer may paint.
const FLORIZE_COLOURS = [
  'rgb(181, 72, 111)',
  'rgb(151, 52, 90)',
  'rgb(168, 63, 101)',
  'rgb(239, 203, 213)',
  'rgb(249, 233, 238)',
  'rgb(251, 242, 245)',
];

interface Shop {
  name: string;
  slug: string;
  email: string;
  colour: { label: string; key: string; hex: string; rgb: string };
  /** Each logo has its own shape, which tells the two pictures apart. */
  logo: { width: number; height: number };
  /** Width of the window the customer buys in. */
  width: number;
  method: 'delivery' | 'pickup';
}

const JACINTA: Shop = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  email: 'casa-jacinta@exemplo.com',
  colour: { label: 'Folha', key: 'leaf', hex: '#1F6B4A', rgb: 'rgb(31, 107, 74)' },
  logo: { width: 480, height: 120 },
  width: 1280,
  method: 'delivery',
};

const TUCUM: Shop = {
  name: 'Ateliê Tucum',
  slug: 'atelie-tucum',
  email: 'atelie-tucum@exemplo.com',
  colour: { label: 'Azul', key: 'blue', hex: '#2B5C8A', rgb: 'rgb(43, 92, 138)' },
  logo: { width: 200, height: 200 },
  width: 390,
  method: 'pickup',
};

/** Every day of the week but the one of today, so the first time is always the one of tomorrow. */
function weekWithoutToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  return [0, 1, 2, 3, 4, 5, 6]
    .filter((day) => day !== weekday)
    .map((day) => ({ weekday: day, startsAt: '14:00', endsAt: '18:00', capacity: 4 }));
}

/** What every screen of a customer shows of the brand, read from what the browser painted. */
function readPaint(page: Page) {
  return page.evaluate(() => {
    const properties = [
      'color',
      'background-color',
      'background-image',
      'border-top-color',
      'border-left-color',
      'border-bottom-color',
      'outline-color',
      'fill',
      'stroke',
    ];
    const painted = new Set<string>();
    const highlights = new Set<string>();
    const brands = new Set<string>();
    for (const element of document.querySelectorAll('[data-brand], [data-brand] *')) {
      brands.add(element.closest('[data-brand]')!.getAttribute('data-brand')!);
      highlights.add(getComputedStyle(element).getPropertyValue('--destaque').trim().toUpperCase());
    }
    for (const element of document.querySelectorAll('body, body *')) {
      if (!element.checkVisibility()) continue;
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && style.content === 'none') continue;
        for (const property of properties) {
          // A border or an outline that is not drawn has a colour all the same.
          const side = property.match(/^(border-\w+|outline)-color$/)?.[1];
          if (side && style.getPropertyValue(`${side}-style`) === 'none') continue;
          painted.add(style.getPropertyValue(property));
        }
      }
    }
    const pictures = [...document.querySelectorAll('img, svg, [style]')].map(
      (element) =>
        `${element.getAttribute('src')} ${element.getAttribute('alt')} ` +
        `${element.getAttribute('aria-label')} ${element.getAttribute('style')}`,
    );
    return {
      brands: [...brands],
      highlights: [...highlights],
      painted: [...painted],
      florizePictures: pictures.filter((text) => /florize/i.test(text)),
    };
  });
}

/** The controls that Tab reaches, in order, from the start of the page. */
async function expectFocusBefore(page: Page, first: Locator, then: Locator): Promise<void> {
  // Past the last control the focus leaves the page for one stop: the order is read from there.
  for (let stops = 0; stops < 80; stops += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement === document.body)) break;
  }
  const isFocused = (control: Locator) =>
    control.evaluate((element) => element === document.activeElement);
  const reached: string[] = [];
  for (let stops = 0; stops < 80 && reached.length < 2; stops += 1) {
    await page.keyboard.press('Tab');
    if (await isFocused(first)) reached.push('content');
    else if (await isFocused(then)) reached.push('summary');
  }
  expect(reached).toEqual(['content', 'summary']);
}

/** The content comes first in the page, even where the summary has nothing to focus. */
async function expectWrittenBefore(first: Locator, then: Locator): Promise<void> {
  const other = await then.elementHandle();
  expect(await first.evaluate((a, b) => !!(a.compareDocumentPosition(b!) & 4), other)).toBe(true);
}

interface Columns {
  /** The last thing of the content, and the first of the summary. */
  content: Locator;
  summary: Locator;
}

describe('two stores, each with its brand, with the real api, worker and database', () => {
  let database: TestDatabase;
  let storage: TestStorage;
  let browser: TestBrowser;
  let viaCep: Server;
  const logoUrls = new Map<string, string>();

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
    // No case of this journey reads an e-mail.
    startProcess('dist/worker.js', {
      ...env,
      SMTP_URL: 'smtp://localhost:1',
      EMAIL_FROM: 'nao-responda@florize.local',
    });
    for (const shop of [JACINTA, TUCUM]) await openStore(shop);
  }, 180_000);

  afterAll(async () => {
    // It also ends the api and the worker.
    await browser?.stop();
    await Promise.all([database?.stop(), storage?.stop()]);
    viaCep?.close();
  });

  async function drawLogo(shop: Shop): Promise<Buffer> {
    const page = await browser.openPage({ path: '/healthz' });
    await page.setViewportSize(shop.logo);
    await page.setContent(`<body style="margin:0;background:${shop.colour.hex}"></body>`);
    const picture = await page.screenshot();
    await page.context().close();
    return picture;
  }

  /** A store with an area, times, one arrangement, and the logo and colour chosen in the panel. */
  async function openStore(shop: Shop): Promise<void> {
    let cookie = '';
    const send = async (method: string, path: string, body?: object) => {
      const response = await fetch(`${browser.url}/api/v1${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: browser.url, Cookie: cookie },
        ...(body && { body: JSON.stringify(body) }),
      });
      expect(response.ok, `${method} ${path} ${response.status}`).toBe(true);
      return response;
    };
    const signUp = await send('POST', '/signup', {
      name: 'Marina Lopes',
      email: shop.email,
      password: PASSWORD,
      storeName: shop.name,
      slug: shop.slug,
    });
    cookie = signUp.headers.get('set-cookie')!.split(';')[0]!;
    await send('PUT', '/store/settings', {
      name: shop.name,
      slug: shop.slug,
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
    await send('PUT', '/store/schedule', { minLeadHours: 2, windows: weekWithoutToday() });
    await fillPanel(shop);
    await send('PUT', '/store/publication', { isPublished: true });
    const settings = (await (await send('GET', '/store/settings')).json()) as { logoUrl: string };
    expect(settings.logoUrl).toBeTruthy();
    logoUrls.set(shop.slug, settings.logoUrl);
  }

  async function fillPanel(shop: Shop): Promise<void> {
    const page = await browser.openPage({ path: '/entrar' });
    const find = (label: string) => page.getByLabel(label, { exact: true });
    await waitForForm(page);
    await find('E-mail').fill(shop.email);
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

    await page.goto(`${browser.url}/painel/configuracoes`);
    await waitForForm(page);
    const picture = await drawLogo(shop);
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: picture });
    await page.getByRole('button', { name: 'Remover' }).waitFor();
    await page.getByRole('radio', { name: shop.colour.label }).check();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await page.getByText('Alterações salvas.').waitFor();
    await page.context().close();
  }

  /** The logo and the colour are the ones of this store, and nothing is of the other or Florize. */
  async function expectBrand(page: Page, shop: Shop): Promise<void> {
    const other = shop === JACINTA ? TUCUM : JACINTA;
    const logo = page.getByRole('banner').getByRole('img', { name: shop.name, exact: true });
    await logo.waitFor();
    expect(await logo.getAttribute('src')).toBe(logoUrls.get(shop.slug));
    await expect
      .poll(() =>
        logo.evaluate((image: HTMLImageElement) => ({
          width: image.naturalWidth,
          height: image.naturalHeight,
        })),
      )
      .toEqual(shop.logo);

    const paint = await readPaint(page);
    const colours = paint.painted.join(' | ');
    expect(paint.brands).toEqual([shop.colour.key]);
    expect(paint.highlights).toEqual([shop.colour.hex]);
    expect(paint.florizePictures).toEqual([]);
    expect(colours).toContain(shop.colour.rgb);
    expect([other.colour.rgb, ...FLORIZE_COLOURS].filter((c) => colours.includes(c))).toEqual([]);
    expect(await page.locator('body').innerText()).not.toContain(other.name);
  }

  async function expectColumns({ content, summary }: Columns, width: number): Promise<void> {
    const left = (await content.boundingBox())!;
    const right = (await summary.boundingBox())!;
    if (width >= 900) {
      expect.soft(right.x, `beside at ${width} px`).toBeGreaterThanOrEqual(left.x + left.width);
    } else {
      expect.soft(right.y, `below at ${width} px`).toBeGreaterThanOrEqual(left.y + left.height);
    }
  }

  /** Brand, widths, columns and axe of the screen as it stands. Leaves the window as it was. */
  async function expectScreen(page: Page, shop: Shop, state: string, columns?: Columns) {
    await expectBrand(page, shop);
    const size = page.viewportSize()!;
    try {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: size.height });
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(scroll, `${state} scrolls sideways at ${width} px`).toBe(width);
        if (columns) await expectColumns(columns, width);
        if (AXE_WIDTHS.includes(width)) await expectUsable(page, `${state} at ${width} px`);
      }
    } finally {
      await page.setViewportSize(size);
    }
  }

  describe.each([JACINTA, TUCUM])('$name, bought at $width px', (shop) => {
    const store = `/loja/${shop.slug}`;
    let page: Page;

    const find = (label: string) => page.getByLabel(label, { exact: true });
    const findButton = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
    const findHeading = (name: string | RegExp) => page.getByRole('heading', { name });

    afterAll(async () => {
      await page?.context().close();
    });

    it('MARC-35 MARC-77 MARC-78 shows the store with its brand', async () => {
      page = await browser.openPage({ path: store, width: shop.width });
      await page.getByRole('link', { name: new RegExp(BOUQUET) }).waitFor();

      await expectScreen(page, shop, 'store');
    });

    it('MARC-35 MARC-77 MARC-78 shows the arrangement with its brand', async () => {
      await page.getByRole('link', { name: new RegExp(BOUQUET) }).click();
      await findButton(/^Adicionar ao carrinho/).waitFor();

      await expectScreen(page, shop, 'arrangement');
    });

    it('MARC-35 MARC-60 MARC-77 MARC-78 shows the cart with its brand', async () => {
      await page.getByRole('textbox').fill('Com carinho');
      await findButton(/^Adicionar ao carrinho/).click();
      const next = findButton('Escolher entrega e horário');
      await expect.poll(() => next.isEnabled()).toBe(true);

      await expectFocusBefore(page, findButton(`Aumentar a quantidade de ${BOUQUET}`), next);
      await expectScreen(page, shop, 'cart');
    });

    it('MARC-35 MARC-48 MARC-49 MARC-60 MARC-77 MARC-78 chooses the time', async () => {
      await findButton('Escolher entrega e horário').click();
      if (shop.method === 'delivery') {
        await find('CEP de quem vai receber').fill(CEP);
        await page.getByText(/Entrega por R\$\s18,00\./).waitFor();
      } else {
        await findButton('Retirada').click();
      }
      const use = page.getByRole('link', { name: 'Usar este horário' });
      await use.waitFor();
      const slot = page.getByRole('main').getByText('14h às 18h', { exact: true });

      await expectFocusBefore(page, findButton('Retirada'), use);
      await expectScreen(page, shop, 'time', { content: slot, summary: use });
    });

    it('MARC-35 MARC-48 MARC-49 MARC-60 MARC-77 MARC-78 fills the data', async () => {
      await page.getByRole('link', { name: 'Usar este horário' }).click();
      await page.waitForURL(`${browser.url}${store}/dados`);
      await find('Nome completo').fill('Rafael Nogueira');
      await find('E-mail').fill('rafael@exemplo.com');
      await find('Celular com DDD').fill('41900000142');
      if (shop.method === 'delivery') {
        await find('Nome de quem recebe').fill('Célia Nogueira');
        await find('Número').fill('85');
      } else {
        await find('Nome de quem retira').fill('Marcos Tanaka');
      }
      const pay = findButton('Pagar com Pix');
      const name = find('Nome completo');

      await expectFocusBefore(page, name, pay);
      // The last field of the form, so that below 900 px the button has to come after all of it.
      const last = find(
        shop.method === 'delivery' ? 'Complemento (opcional)' : 'Nome de quem retira',
      );
      await expectScreen(page, shop, 'data', { content: last, summary: pay });
    });

    it('MARC-35 MARC-48 MARC-49 MARC-60 MARC-77 MARC-78 waits for the payment', async () => {
      await findButton('Pagar com Pix').click();
      await page.waitForURL(`**${store}/pagamento/*`);
      const simulate = findButton('Simular pagamento aprovado');
      await simulate.waitFor();
      const order = findHeading(/^Pedido \d+$/);

      await expectWrittenBefore(simulate, order);
      await expectScreen(page, shop, 'payment', { content: simulate, summary: order });
    });

    it('MARC-35 MARC-48 MARC-49 MARC-60 MARC-77 MARC-78 shows it confirmed', async () => {
      await findButton('Simular pagamento aprovado').click();
      await findHeading(/estão garantidas/).waitFor();
      const back = page.getByRole('link', { name: 'Voltar para a loja' });
      const order = findHeading(/^Pedido \d+$/);

      await expectWrittenBefore(back, order);
      await expectScreen(page, shop, 'confirmed', { content: back, summary: order });
    });

    it('MARC-35 MARC-48 MARC-49 MARC-60 MARC-77 MARC-78 follows the order', async () => {
      await page.getByRole('link', { name: 'Acompanhar pedido' }).click();
      await page.waitForURL('**/pedido/*');
      const what = findHeading('O que vai');
      await what.waitFor();
      const lastStep = page
        .getByRole('main')
        .getByRole('list')
        .first()
        .getByRole('listitem')
        .last();

      await expectWrittenBefore(lastStep, what);
      await expectScreen(page, shop, 'tracking', { content: lastStep, summary: what });
    });
  });
});
