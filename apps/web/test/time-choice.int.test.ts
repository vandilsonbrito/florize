import type { Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { fakeWindow } from './fake-availability';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/horario`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const AVAILABILITY = `GET /api/v1/stores/${SLUG}/availability`;

const line = (productId: string, name: string, quantity: number) => ({
  id: `line-${productId}`,
  productId,
  name,
  quantity,
  message: '',
  seenPriceCents: 18900,
});
const cartOf = (quantity: number) =>
  quantity === 0 ? [] : [line('astromelias', 'Buquê de astromélias', quantity)];

describe('the choice of the day and the time', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => api.reset());

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function visit(path: string, quantity: number, options: PageOptions = {}): Promise<Page> {
    const value = JSON.stringify({ version: 1, items: cartOf(quantity) });
    const page = await browser.openPage({
      path,
      width: 390,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
      ...options,
    });
    pages.push(page);
    return page;
  }

  async function open(quantity = 2, options: PageOptions = {}): Promise<Page> {
    const page = await visit(PATH, quantity, options);
    await findDays(page).first().waitFor();
    return page;
  }

  const findDays = (page: Page) => page.getByRole('group', { name: 'Dia' }).getByRole('button');
  // A text would be trimmed, and "6 de" is also in "16 de".
  const findDay = (page: Page, day: number) =>
    findDays(page).filter({ hasText: new RegExp(`\\b${day} de `) });
  const findSlots = (page: Page, date: string) =>
    page.getByRole('group', { name: date }).getByRole('button');
  const findSlot = (page: Page, hours: string) =>
    page.getByRole('button', { name: new RegExp(`^${hours}`) });
  const read = async (locator: ReturnType<typeof findDays>) =>
    (await locator.allTextContents()).map((text) => text.trim());
  const readMain = (page: Page) => page.getByRole('main').innerText();
  const isPressed = (locator: ReturnType<typeof findDays>) => locator.getAttribute('aria-pressed');
  const asked = () =>
    api.requests.map((request) => request.route).filter((route) => route.startsWith(AVAILABILITY));
  const today = () => api.stores.get(SLUG)!.days[0]!;

  it('HORA-01 opens the step from the cart, for the arrangements in it', async () => {
    const page = await visit(`${STORE}/carrinho`, 2);

    await page.getByRole('button', { name: 'Escolher entrega e horário' }).click();
    await findDays(page).first().waitFor();

    expect(await page.title()).toBe('Entrega e horário');
    expect(await page.getByRole('img', { name: 'Etapa 1 de 3' }).count()).toBe(1);
    expect(await readMain(page)).toContain('Que dia?');
    expect(await readMain(page)).toContain('Seus 2 arranjos ocupam 2 vagas.');
    expect(asked()).toEqual([`${AVAILABILITY}?quantity=2`]);
  });

  it('HORA-14 shows 7 days from today of the store, on a device in another time zone', async () => {
    const page = await open(2, { timezoneId: 'Pacific/Kiritimati' });

    expect(await read(findDays(page))).toEqual([
      'qui. 6 de maio, Com vaga',
      'sex. 7 de maio, Com vaga',
      'sáb. 8 de maio, Com vaga',
      'dom. 9 de maio, Esgotado',
      'seg. 10 de maio, Fechado',
      'ter. 11 de maio, Com vaga',
      'qua. 12 de maio, Com vaga',
      'Outra data',
    ]);
  });

  it('HORA-66 opens with the first possible day and time chosen', async () => {
    today().windows = [fakeWindow('10:00', '12:00', 0)];

    const page = await open();

    expect(await isPressed(findDay(page, 7))).toBe('true');
    expect(await isPressed(findSlot(page, '10h às 12h'))).toBe('true');
  });

  it('HORA-04 offers a time with room for the whole cart, with its vacancies', async () => {
    const page = await open();

    const slot = findSlot(page, '14h às 16h');

    expect(await slot.isEnabled()).toBe(true);
    expect(await slot.innerText()).toContain('5 vagas');
  });

  it.each([
    ['HORA-05', '16h às 18h', 3, 2, 'Só 2 vagas, você precisa de 3'],
    ['HORA-06', '8h às 10h', 2, 0, 'Esgotado'],
  ])('%s does not offer %s with %i arrangements', async (_id, hours, quantity, vacancies, note) => {
    const [from, to] = hours
      .split(' às ')
      .map((hour) => `${hour.slice(0, -1).padStart(2, '0')}:00`);
    today().windows = [fakeWindow(from!, to!, vacancies), fakeWindow('20:00', '22:00', 9)];

    const page = await open(quantity);
    const slot = findSlot(page, hours);

    expect(await slot.isDisabled()).toBe(true);
    expect(await slot.innerText()).toContain(note);
  });

  it('HORA-61 crosses out a time whose lead time is over', async () => {
    today().windows = [
      { ...fakeWindow('10:00', '12:00', 5), isPastLeadTime: true },
      fakeWindow('14:00', '16:00', 5),
    ];

    const page = await open();
    const slot = findSlot(page, '10h às 12h');

    expect(await slot.isDisabled()).toBe(true);
    expect(await slot.innerText()).toContain('Prazo encerrado');
    expect(
      await slot.locator('b').evaluate((element) => getComputedStyle(element).textDecorationLine),
    ).toBe('line-through');
  });

  it.each([
    ['HORA-10', 'a closed date', 10, 'Fechado'],
    ['HORA-62', 'a date with only blocked times', 6, 'Fechado'],
    ['HORA-63', 'a date with no possible time', 9, 'Esgotado'],
  ])('%s does not offer %s', async (id, _case, date, note) => {
    // The api answers a date with only blocked times as closed, without them.
    if (id === 'HORA-62') Object.assign(today(), { isClosed: true, windows: [] });

    const page = await open();
    const day = findDay(page, date);

    expect(await day.isDisabled()).toBe(true);
    expect(await day.textContent()).toContain(note);
  });

  it('HORA-32 shows the times of the day touched, with the first possible one chosen', async () => {
    const page = await open();
    await findSlot(page, '14h às 16h').click();

    await findDay(page, 7).click();

    expect(await read(findSlots(page, 'Sexta, 7 de maio'))).toEqual([
      '8h às 10h Esgotado',
      '10h às 12h 5 vagas, selecionado',
      '14h às 16h 5 vagas',
      '16h às 18h Só 1 vaga, você precisa de 2',
    ]);
  });

  it('HORA-33 marks the time touched and clears the one before', async () => {
    const page = await open();

    await findSlot(page, '14h às 16h').click();

    expect(await isPressed(findSlot(page, '14h às 16h'))).toBe('true');
    expect(await findSlot(page, '14h às 16h').innerText()).toContain('5 vagas, selecionado');
    expect(await isPressed(findSlot(page, '10h às 12h'))).toBe('false');
    expect(await findSlot(page, '10h às 12h').innerText()).not.toContain('selecionado');
  });

  it('HORA-50 speaks of one arrangement in the singular', async () => {
    const page = await open(1);

    expect(await readMain(page)).toContain('Seu arranjo ocupa 1 vaga.');
    expect(await findSlot(page, '16h às 18h').innerText()).toContain('1 vaga');
  });

  it('HORA-74 counts every arrangement of the cart after "Ver horários"', async () => {
    const page = await visit(STORE, 3);
    // The page of the store asks for its own next time, of 1 arrangement.
    await page.getByText('Próxima vaga').waitFor();
    api.requests = [];

    await page.getByRole('link', { name: 'Ver horários' }).click();
    await findDays(page).first().waitFor();

    expect(asked()).toEqual([`${AVAILABILITY}?quantity=3`]);
  });

  it('HORA-67 shows the times for 1 arrangement with the cart empty', async () => {
    const page = await open(0);

    expect(asked()).toEqual([`${AVAILABILITY}?quantity=1`]);
    expect(await findSlot(page, '16h às 18h').isEnabled()).toBe(true);
    expect(await readMain(page)).not.toContain('Seu arranjo');
  });

  it.each([
    [1, '1 arranjo'],
    [6, '6 arranjos'],
  ])('HORA-38 says that no date serves %i and keeps the cart', async (quantity, words) => {
    for (const day of api.stores.get(SLUG)!.days) {
      day.windows = day.windows.map((item) => ({ ...item, vacancies: quantity - 1 }));
    }

    const page = await open(quantity);

    expect(await readMain(page)).toContain(
      `Não há horários para ${words} nas datas que a loja atende. Seu carrinho está salvo.`,
    );
    expect(await readMain(page)).not.toContain('nesta semana');
    expect(await page.evaluate((key) => localStorage.getItem(key), CART_KEY)).toContain(
      `"quantity":${quantity}`,
    );
  });

  it('HORA-39 goes back to the cart with the same items', async () => {
    const page = await open(2);

    await page.getByRole('link', { name: 'Voltar' }).click();

    await page.waitForURL(`${browser.url}${STORE}/carrinho`);
    await page.getByRole('heading', { name: '2 arranjos no carrinho' }).waitFor();
  });

  it('HORA-44 shows blocks while it asks, with nothing to choose', async () => {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(`${AVAILABILITY}?quantity=2`, { status: 200, body: {}, after });
    const page = await visit(PATH, 2);

    const loading = page.getByRole('status').filter({ hasText: 'Carregando horários' });
    await loading.waitFor();

    // A block is an empty box: it has no role nor text to be found by.
    const blocks = loading.locator('div:empty');
    expect(await blocks.count()).toBe(11);
    for (const block of await blocks.all()) expect(await block.isVisible()).toBe(true);
    expect(await findDays(page).count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Usar este horário' }).count()).toBe(0);
    api.followContractOn(`${AVAILABILITY}?quantity=2`);
    release();
  });

  it('HORA-44 sends nothing about the days before the cart is read', async () => {
    const html = await (await fetch(`${browser.url}${PATH}`)).text();

    expect(html).toContain('Carregando horários');
    expect(html).not.toContain('Que dia?');
    expect(asked()).toEqual([]);
  });

  it('HORA-44 does not stay loading when the times do not come', async () => {
    api.answer(`${AVAILABILITY}?quantity=2`, { status: 500 });
    const page = await visit(PATH, 2);
    await page.getByRole('heading', { name: 'Não conseguimos carregar os horários' }).waitFor();
    api.followContractOn(`${AVAILABILITY}?quantity=2`);

    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await findDays(page).first().waitFor();
  });

  const findOtherDate = (page: Page) => page.getByRole('button', { name: 'Outra data' });
  const findPrevious = (page: Page) => page.getByRole('button', { name: 'Semana anterior' });
  const findNext = (page: Page) => page.getByRole('button', { name: 'Próxima semana' });
  const hasFocusOnDays = (page: Page) =>
    page.getByRole('group', { name: 'Dia' }).evaluate((grid) => grid === document.activeElement);

  it('HORA-15 shows the 7 days that follow "Outra data" in the same grid', async () => {
    const [closed, soldOut] = [api.stores.get(SLUG)!.days[8]!, api.stores.get(SLUG)!.days[9]!];
    Object.assign(closed, { isClosed: true, windows: [] });
    soldOut.windows = soldOut.windows.map((item) => ({ ...item, vacancies: 0 }));
    const page = await open();

    await findOtherDate(page).press('Enter');
    await findDay(page, 13).waitFor();

    expect(await read(findDays(page))).toEqual([
      'qui. 13 de maio, Com vaga',
      'sex. 14 de maio, Fechado',
      'sáb. 15 de maio, Esgotado',
      'dom. 16 de maio, Com vaga',
      'seg. 17 de maio, Com vaga',
      'ter. 18 de maio, Com vaga',
      'qua. 19 de maio, Com vaga',
    ]);
    expect(asked().at(-1)).toBe(`${AVAILABILITY}?quantity=2&date=2027-05-13`);
    expect(await findOtherDate(page).count()).toBe(0);
    expect(await findPrevious(page).isEnabled()).toBe(true);
    expect(await findNext(page).isEnabled()).toBe(true);
    expect(await hasFocusOnDays(page)).toBe(true);
    expect(await isPressed(findDay(page, 13))).toBe('true');
    expect(await isPressed(findSlot(page, '10h às 12h'))).toBe('true');
  });

  it('HORA-15 goes back to the first week, where there is no week before', async () => {
    const page = await open();
    await findOtherDate(page).click();
    await findDay(page, 13).waitFor();

    await findPrevious(page).press('Enter');
    await findDay(page, 6).waitFor();

    expect(await findPrevious(page).isDisabled()).toBe(true);
    expect(await findNext(page).isEnabled()).toBe(true);
    expect(await findOtherDate(page).count()).toBe(0);
    expect(await hasFocusOnDays(page)).toBe(true);
  });

  it('HORA-15 stops at the last date that the store takes', async () => {
    const page = await open();
    await findOtherDate(page).click();

    for (const first of [13, 20, 27]) {
      await findDay(page, first).waitFor();
      await findNext(page).click();
    }
    await findDay(page, 3).waitFor();

    expect(await findDays(page).count()).toBe(3);
    expect(await findNext(page).isDisabled()).toBe(true);
    expect(await findPrevious(page).isEnabled()).toBe(true);
  });

  it('HORA-15 offers the week before when the first possible time is in a later one', async () => {
    for (const day of api.stores.get(SLUG)!.days.slice(0, 7)) {
      Object.assign(day, { isClosed: true, windows: [] });
    }

    const page = await open();

    expect(await findDay(page, 13).count()).toBe(1);
    expect(await findPrevious(page).isEnabled()).toBe(true);
    expect(await findOtherDate(page).count()).toBe(0);
  });

  it('HORA-15 has no other date when the limit is within the first 7 days', async () => {
    const store = api.stores.get(SLUG)!;
    store.days = store.days.slice(0, 5);

    const page = await open();

    expect(await findDays(page).count()).toBe(5);
    expect(await findOtherDate(page).count()).toBe(0);
    expect(await findNext(page).count()).toBe(0);
  });

  it.each([320, 390, 1280])('HORA-59 has no horizontal scroll at %i px', async (width) => {
    const page = await open(3, { width });
    await findOtherDate(page).click();
    await findNext(page).waitFor();

    const sizes = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      window.innerWidth,
    ]);

    expect(sizes[0]).toBe(sizes[1]);
  });
  const store = () => api.stores.get(SLUG)!;
  const PICKUP = 'Rua das Camélias, 210';
  const DELIVERY = `GET /api/v1/stores/${SLUG}/delivery`;
  const ADDRESS = `GET /api/v1/stores/${SLUG}/address`;
  const findCep = (page: Page) => page.getByLabel('CEP de quem vai receber');
  const findMethod = (page: Page, name: 'Entrega' | 'Retirada') =>
    page.getByRole('button', { name, exact: true });
  // The space that the price has is one that does not break.
  const readText = async (page: Page) =>
    (await readMain(page)).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const waitForText = (page: Page, text: string) =>
    expect.poll(() => readText(page)).toContain(text);

  describe('the summary beside the choice', () => {
    const findSummary = (page: Page) => page.getByRole('heading', { name: 'Seu pedido' });
    const findArrangements = (page: Page) =>
      page.getByRole('main').getByRole('listitem').filter({ hasText: 'astromélias' });
    const boxOf = async (part: Locator) => (await part.boundingBox())!;
    /** From the title of the summary on. */
    const readSummary = async (page: Page) => {
      const text = await readText(page);
      return text.slice(text.indexOf('Seu pedido'));
    };

    it.each([900, 1280, 1920])(
      'MARC-48 MARC-44 puts the summary beside the choice on a window of %i px',
      async (width) => {
        const page = await open(2, { width });
        await findCep(page).fill('80420000');

        const days = await boxOf(page.getByRole('group', { name: 'Dia' }));
        const title = await boxOf(findSummary(page));
        const use = await boxOf(findUse(page));

        expect(title.x).toBeGreaterThan(days.x + days.width);
        expect(use.x).toBe(title.x);
        expect(title.y).toBeLessThan(days.y);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      },
    );

    it('MARC-44 takes the widths of the design on a window of 1280 px', async () => {
      const page = await open(2, { width: 1280 });
      await findCep(page).fill('80420000');

      const days = await boxOf(page.getByRole('group', { name: 'Dia' }));
      const use = await boxOf(findUse(page));

      expect([days.x, days.width]).toEqual([80, 616]);
      expect([use.x, use.width]).toEqual([808, 392]);
    });

    it.each([320, 390, 899])(
      'MARC-49 MARC-45 puts the summary after the choice, without the list, on %i px',
      async (width) => {
        const page = await open(2, { width });

        const slots = await boxOf(page.getByRole('group', { name: 'Quinta, 6 de maio' }));
        const title = await boxOf(findSummary(page));

        expect(title.y).toBeGreaterThan(slots.y + slots.height);
        expect(await findArrangements(page).count()).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      },
    );

    it('MARC-52 shows each arrangement with its photo, its price and its card', async () => {
      const page = await open(2, { width: 1280 });

      const item = findArrangements(page);
      await item.locator('img').waitFor();

      expect((await item.innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n')).toBe(
        '2 × Buquê de astromélias\nSem cartão\nR$ 378,00',
      );
    });

    it('MARC-55 shows the arrangements and the subtotal before a time is chosen', async () => {
      for (const day of store().days) {
        day.windows = day.windows.map((item) => ({ ...item, vacancies: 0 }));
      }

      const page = await open(2, { width: 1280 });

      expect(await readSummary(page)).toContain('Subtotal\nR$ 378,00');
      expect(await readSummary(page)).not.toMatch(/das |Total|Informe um CEP/);
      expect(await findArrangements(page).count()).toBe(1);
      expect(await findUse(page).count()).toBe(0);
    });

    it('MARC-56 asks for a served CEP where the button would be', async () => {
      const page = await open(2, { width: 1280 });

      const message = await boxOf(page.getByText('Informe um CEP atendido para continuar.'));
      const title = await boxOf(findSummary(page));

      expect(message.x).toBe(title.x);
      expect(await readSummary(page)).not.toContain('Entrega\n');
      expect(await findUse(page).count()).toBe(0);
    });

    it('MARC-57 offers the arrangements in the place of the summary', async () => {
      const page = await open(0, { width: 1280 });

      const offer = await boxOf(page.getByRole('link', { name: 'Escolher arranjos' }));

      expect([offer.x, offer.width]).toEqual([808, 392]);
      expect(await findSummary(page).count()).toBe(0);
    });

    it('MARC-81 writes the pickup in the summary, and no line of delivery', async () => {
      store().pickupAddress = PICKUP;
      const page = await open(2);

      await findMethod(page, 'Retirada').click();

      await expect.poll(() => readSummary(page)).toContain('Retirada na loja\nSem taxa');
      expect(await readSummary(page)).not.toContain('Entrega\n');
    });

    it('MARC-60 moves the focus through the choice and then the summary', async () => {
      const page = await open(2, { width: 1280 });
      await findCep(page).fill('80420000');
      await findUse(page).waitFor();

      await findSlot(page, '14h às 16h').focus();
      await page.keyboard.press('Tab');

      await expectFocusOn(page, findUse(page));
    });
  });

  it('HORA-16 looks the CEP up at its eighth number, with nothing else to touch', async () => {
    const page = await open();
    expect(await readMain(page)).toContain('Como quer receber?');

    await findCep(page).pressSequentially('8042000');
    expect(api.received(`${DELIVERY}?cep=8042000`)).toEqual([]);
    await findCep(page).press('0');

    await waitForText(page, 'Entrega por R$ 18,00.');
    expect(api.received(`${DELIVERY}?cep=80420000`)).toHaveLength(1);
    expect(page.url()).toBe(`${browser.url}${PATH}`);
  });

  it('HORA-16 says that the CEP was not looked up, and tries again', async () => {
    api.answer(`${DELIVERY}?cep=80420000`, { status: 500 });
    const page = await open();
    await findCep(page).fill('80420000');
    await waitForText(page, 'Não foi possível consultar o CEP.');
    api.followContractOn(`${DELIVERY}?cep=80420000`);

    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await waitForText(page, 'Entrega por R$ 18,00.');
    expect(await readText(page)).not.toContain('Não foi possível consultar o CEP.');
  });

  it('HORA-25 shows the neighborhood and the city before the fee', async () => {
    const page = await open();

    await findCep(page).fill('80420000');

    await waitForText(page, 'Batel, Curitiba. Entrega por R$ 18,00.');
  });

  it('HORA-26 shows only the city before the fee without a neighborhood', async () => {
    store().addresses.get('80420000')!.neighborhood = null;
    const page = await open();

    await findCep(page).fill('80420000');

    await waitForText(page, 'Curitiba. Entrega por R$ 18,00.');
    expect(await readText(page)).not.toContain('Batel');
  });

  it.each([
    ['fails', { status: 500 }],
    ['drops the connection', { status: 0, drop: true }],
    ['does not know the CEP', { status: 200, body: { address: null } }],
  ])('HORA-27 shows only the fee when the address %s', async (_case, answer) => {
    api.answer(`${ADDRESS}?cep=80420000`, answer);
    const page = await open();

    await findCep(page).fill('80420000');

    await waitForText(page, 'Entrega por R$ 18,00.');
    expect(await readText(page)).not.toContain('Curitiba');
    expect(await readText(page)).not.toContain('Não foi possível');
  });

  it('HORA-31 shows the fee and the times without waiting for the address', async () => {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(`${ADDRESS}?cep=80420000`, {
      status: 200,
      body: { address: store().addresses.get('80420000') },
      after,
    });
    const page = await open();

    await findCep(page).fill('80420000');

    await waitForText(page, 'Entrega por R$ 18,00.');
    expect(await findDays(page).count()).toBe(8);
    expect(await readText(page)).not.toContain('Curitiba');
    release();
    await waitForText(page, 'Batel, Curitiba. Entrega por R$ 18,00.');
  });

  it('HORA-57 shows only the result of the last CEP', async () => {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(`${DELIVERY}?cep=80420000`, {
      status: 200,
      body: { isServed: true, areaName: 'Batel', feeCents: 1800, isPickupOffered: false },
      after,
    });
    const page = await open();
    await findCep(page).fill('80420000');
    await expect.poll(() => api.received(`${DELIVERY}?cep=80420000`).length).toBe(1);

    await findCep(page).fill('80010000');
    await waitForText(page, 'Centro, Curitiba. Entrega por R$ 15,00.');
    release();
    await findSlot(page, '14h às 16h').click();

    expect(await readText(page)).toContain('Centro, Curitiba. Entrega por R$ 15,00.');
    expect(await readText(page)).not.toContain('18,00');
  });

  it('HORA-57 HORA-34 drops the fee of the CEP before while the next one is asked', async () => {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(`${DELIVERY}?cep=80010000`, {
      status: 200,
      body: { isServed: true, areaName: 'Centro', feeCents: 1500, isPickupOffered: false },
      after,
    });
    const page = await open(2);
    await findCep(page).fill('80420000');
    await waitForText(page, 'Total\nR$ 396,00');

    await findCep(page).fill('80010000');
    await expect.poll(() => api.received(`${DELIVERY}?cep=80010000`).length).toBe(1);

    await waitForText(page, 'Total\nR$ 378,00');
    expect(await readText(page)).not.toContain('18,00');
    expect(await findUse(page).count()).toBe(0);
    release();
    await waitForText(page, 'Total\nR$ 393,00');
    await findUse(page).waitFor();
  });

  it.each([
    ['HORA-18', PICKUP, 'Não atendemos esta região. Confira o CEP ou escolha retirar na loja.'],
    ['HORA-19', null, 'Não atendemos esta região. Confira o CEP.'],
  ])('%s refuses a CEP out of the areas', async (_id, pickupAddress, message) => {
    store().pickupAddress = pickupAddress;
    const page = await open();

    await findCep(page).fill('01001000');

    await waitForText(page, message);
    expect(await findCep(page).getAttribute('aria-invalid')).toBe('true');
  });

  it('HORA-65 never suggests the pickup of a store without one', async () => {
    const page = await open();

    await findCep(page).fill('01001000');
    await waitForText(page, 'Não atendemos esta região.');

    expect(await readText(page)).not.toMatch(/retir/i);
  });

  it('HORA-21 shows where to fetch the order, without fee and without CEP', async () => {
    store().pickupAddress = PICKUP;
    const page = await open();
    await findCep(page).fill('80420000');
    await waitForText(page, 'Entrega por R$ 18,00.');

    await findMethod(page, 'Retirada').click();

    expect(await findMethod(page, 'Retirada').getAttribute('aria-pressed')).toBe('true');
    expect(await findMethod(page, 'Entrega').getAttribute('aria-pressed')).toBe('false');
    expect(await readText(page)).toContain(`${PICKUP}. Sem taxa.`);
    expect(await findCep(page).count()).toBe(0);
    expect(await readText(page)).not.toContain('18,00');
  });

  it('HORA-22 offers only delivery with the pickup off', async () => {
    const page = await open();

    expect(await findMethod(page, 'Entrega').getAttribute('aria-pressed')).toBe('true');
    expect(await findMethod(page, 'Retirada').count()).toBe(0);
  });

  it('HORA-23 offers only pickup without an active area', async () => {
    Object.assign(store(), { pickupAddress: PICKUP, isDeliveryOffered: false, areas: [] });

    const page = await open();

    expect(await findMethod(page, 'Retirada').getAttribute('aria-pressed')).toBe('true');
    expect(await findMethod(page, 'Entrega').count()).toBe(0);
    expect(await findCep(page).count()).toBe(0);
    expect(await readText(page)).toContain(`${PICKUP}. Sem taxa.`);
  });

  it('HORA-24 gives the CEP back after the pickup', async () => {
    store().pickupAddress = PICKUP;
    const page = await open();
    await findCep(page).fill('80420000');

    await findMethod(page, 'Retirada').click();
    await findMethod(page, 'Entrega').click();

    expect(await findCep(page).inputValue()).toBe('80420-000');
    await waitForText(page, 'Entrega por R$ 18,00.');
  });

  it('HORA-13 keeps the same times and vacancies in both ways to receive', async () => {
    store().pickupAddress = PICKUP;
    const page = await open();
    await findSlot(page, '14h às 16h').click();
    const before = await read(findSlots(page, 'Quinta, 6 de maio'));

    await findMethod(page, 'Retirada').click();

    expect(await read(findSlots(page, 'Quinta, 6 de maio'))).toEqual(before);
    expect(asked()).toHaveLength(1);
  });
  const CHOICE_KEY = 'florize:time-choice:store-casa-jacinta';
  const findUse = (page: Page) => page.getByRole('link', { name: 'Usar este horário' });
  const readChoice = async (page: Page) =>
    JSON.parse((await page.evaluate((key) => sessionStorage.getItem(key), CHOICE_KEY))!) as unknown;

  /** Delivery to a served CEP, on friday at 14h. */
  async function choose(page: Page): Promise<void> {
    await findCep(page).fill('80420000');
    await waitForText(page, 'Batel, Curitiba. Entrega por R$ 18,00.');
    await findDay(page, 7).click();
    await findSlot(page, '14h às 16h').click();
  }

  async function goOn(page: Page): Promise<void> {
    await findUse(page).click();
    await page.waitForURL(`${browser.url}${STORE}/dados`);
  }

  it('HORA-17 adds the fee of the area to the total', async () => {
    const page = await open(2);
    await waitForText(page, 'Total\nR$ 378,00');

    await findCep(page).fill('80420000');

    await waitForText(page, 'Total\nR$ 396,00');
  });

  it('HORA-21 takes the fee out of the total of a pickup', async () => {
    store().pickupAddress = PICKUP;
    const page = await open(2);
    await choose(page);

    await findMethod(page, 'Retirada').click();

    await waitForText(page, 'Retirada na loja\nSem taxa\nTotal\nR$ 378,00');
    expect(await findUse(page).count()).toBe(1);
  });

  it.each([
    ['without a CEP', ''],
    ['with a refused CEP', '01001000'],
  ])('HORA-20 asks for a served CEP %s', async (_case, cep) => {
    const page = await open();

    await findCep(page).fill(cep);
    if (cep) await waitForText(page, 'Não atendemos esta região.');

    expect(await readText(page)).toContain('Informe um CEP atendido para continuar.');
    expect(await findUse(page).count()).toBe(0);
  });

  it('HORA-34 writes in the summary what is chosen', async () => {
    store().pickupAddress = PICKUP;
    const page = await open();
    await waitForText(page, 'qui., 6 de maio, das 10h às 12h\n');

    await choose(page);
    await waitForText(
      page,
      'sex., 7 de maio, das 14h às 16h\n2 arranjos\nR$ 378,00\nEntrega\nR$ 18,00\nTotal\nR$ 396,00',
    );
    await findMethod(page, 'Retirada').click();

    await waitForText(page, 'sex., 7 de maio, das 14h às 16h\n');
  });

  it('HORA-35 opens the step of the data with what was chosen', async () => {
    const page = await open();
    await choose(page);

    await goOn(page);

    expect(await readChoice(page)).toEqual({
      method: 'delivery',
      cep: '80420000',
      feeCents: 1800,
      address: store().addresses.get('80420000'),
      date: '2027-05-07',
      windowId: 'window-1400',
      startsAt: '14:00',
      endsAt: '16:00',
    });
  });

  it('HORA-36 takes no vacancy when a time is used', async () => {
    const page = await open();
    await choose(page);

    await goOn(page);

    expect(api.requests.filter(({ route }) => !route.startsWith('GET '))).toEqual([]);
  });

  it('HORA-37 does not go on without a chosen time', async () => {
    for (const day of store().days) {
      day.windows = day.windows.map((item) => ({ ...item, vacancies: 0 }));
    }

    const page = await open();

    expect(await findUse(page).count()).toBe(0);
    expect(await readText(page)).not.toContain('Total');
  });

  it('HORA-68 offers the arrangements, and not to go on, with the cart empty', async () => {
    const page = await open(0);
    await findCep(page).fill('80420000');
    await waitForText(page, 'Entrega por R$ 18,00.');

    expect(await findUse(page).count()).toBe(0);
    await page.getByRole('link', { name: 'Escolher arranjos' }).click();
    await page.waitForURL(`${browser.url}${STORE}#arranjos`);
  });

  it.each([
    ['without a street', { street: null, neighborhood: 'Batel', city: 'Curitiba', state: 'PR' }],
    ['unknown', null],
  ])('HORA-28 tells the step of the data that the address is %s', async (_case, address) => {
    api.answer(`${ADDRESS}?cep=80420000`, { status: 200, body: { address } });
    const page = await open();
    await findCep(page).fill('80420000');
    await waitForText(page, 'Entrega por R$ 18,00.');
    await expect.poll(() => api.received(`${ADDRESS}?cep=80420000`).length).toBe(1);
    if (address) await waitForText(page, 'Batel, Curitiba.');

    await goOn(page);

    expect(await readChoice(page)).toMatchObject({ address, feeCents: 1800 });
  });

  it('HORA-40 keeps everything in the step of the data, and goes back to the times', async () => {
    const page = await open(2);
    await choose(page);

    await goOn(page);
    await page.getByRole('heading', { name: 'Quem está comprando?' }).waitFor();

    expect(await page.evaluate((key) => localStorage.getItem(key), CART_KEY)).toContain(
      '"quantity":2',
    );
    expect(await readChoice(page)).toMatchObject({ windowId: 'window-1400' });
    await page.getByRole('link', { name: 'Voltar' }).click();
    await page.waitForURL(`${browser.url}${PATH}`);
  });

  it('HORA-40 gives the choice back after the step of the data, and asks again', async () => {
    const page = await open();
    await choose(page);
    await goOn(page);
    const before = asked().length;

    await page.getByRole('link', { name: 'Voltar' }).click();
    await waitForText(
      page,
      'sex., 7 de maio, das 14h às 16h\n2 arranjos\nR$ 378,00\nEntrega\nR$ 18,00\nTotal\nR$ 396,00',
    );

    expect(await findCep(page).inputValue()).toBe('80420-000');
    expect(await isPressed(findDay(page, 7))).toBe('true');
    expect(await isPressed(findSlot(page, '14h às 16h'))).toBe('true');
    expect(asked().slice(before)).toEqual([`${AVAILABILITY}?quantity=2&date=2027-05-07`]);
  });

  it('HORA-40 gives back a pickup on a later week after a reload', async () => {
    store().pickupAddress = PICKUP;
    const page = await open();
    await findMethod(page, 'Retirada').click();
    await findOtherDate(page).click();
    await findDay(page, 14).click();
    await findSlot(page, '14h às 16h').click();

    await page.reload();
    await findDay(page, 14).waitFor();

    expect(await findMethod(page, 'Retirada').getAttribute('aria-pressed')).toBe('true');
    expect(await isPressed(findDay(page, 14))).toBe('true');
    expect(await isPressed(findSlot(page, '14h às 16h'))).toBe('true');
  });

  it('HORA-40 marks the first possible time when the chosen one is gone', async () => {
    const page = await open();
    await choose(page);
    await goOn(page);
    store().days[1]!.windows = [fakeWindow('10:00', '12:00', 5), fakeWindow('14:00', '16:00', 0)];

    await page.getByRole('link', { name: 'Voltar' }).click();

    await waitForText(page, 'sex., 7 de maio, das 10h às 12h\n');
  });

  it.each([320, 390, 1280])('HORA-59 has a usable step with a choice at %i px', async (width) => {
    store().pickupAddress = PICKUP;
    const page = await open(3, { width });
    await choose(page);

    await expectUsable(page, `the step with a choice at ${width} px`);
    await goOn(page);
    await expectUsable(page, `the step of the data at ${width} px`);
  });
  const FAILURE = 'Não conseguimos carregar os horários';
  const findFailure = (page: Page) => page.getByRole('heading', { name: FAILURE });
  const findTalk = (page: Page) => page.getByRole('link', { name: 'Falar com a loja' });

  async function openFailed(options: PageOptions = {}): Promise<Page> {
    api.answer(`${AVAILABILITY}?quantity=2`, { status: 500 });
    const page = await visit(PATH, 2, options);
    await findFailure(page).waitFor();
    return page;
  }

  it.each([320, 390, 1280])('HORA-41 shows the failure of the capture at %i px', async (width) => {
    const page = await openFailed({ width });

    expect(await readText(page)).toContain(
      'Pode ser a sua internet ou um problema nosso. Seu carrinho está salvo.',
    );
    expect(await page.getByRole('button', { name: 'Tentar de novo' }).count()).toBe(1);
    expect(await findTalk(page).count()).toBe(1);
    expect(await findUse(page).count()).toBe(0);
    // From 900 px on, the menu of the store takes the place of the arrow (MARC-50).
    expect(await page.getByRole('link', { name: 'Voltar' }).count()).toBe(width < 900 ? 1 : 0);
    await expectUsable(page, `the failure at ${width} px`);
  });

  it('HORA-42 comes back with the times and the CEP already given', async () => {
    const nextWeek = `${AVAILABILITY}?quantity=2&date=2027-05-13`;
    const page = await open();
    await findCep(page).fill('80420000');
    await waitForText(page, 'Entrega por R$ 18,00.');
    api.answer(nextWeek, { status: 500 });
    await findOtherDate(page).click();
    await findFailure(page).waitFor();
    api.followContractOn(nextWeek);

    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await findDay(page, 13).waitFor();
    expect(await findCep(page).inputValue()).toBe('80420-000');
    await waitForText(page, 'Batel, Curitiba. Entrega por R$ 18,00.');
  });

  it('HORA-43 talks to the store on WhatsApp, without an order number', async () => {
    const page = await openFailed();

    expect(await findTalk(page).getAttribute('href')).toBe('https://wa.me/5541999990000');
  });

  it('HORA-43 offers no conversation to a store without a phone', async () => {
    store().phone = '';

    const page = await openFailed();

    expect(await findTalk(page).count()).toBe(0);
  });

  it.each([
    ['another week', (page: Page) => findOtherDate(page).click()],
    ['a CEP', (page: Page) => findCep(page).fill('80420000')],
  ])('HORA-71 shows no page for a store unpublished before %s is asked', async (_case, ask) => {
    const page = await open();
    api.stores.delete(SLUG);

    await ask(page);

    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor();
    expect(await findFailure(page).count()).toBe(0);
  });

  const FULL_WEEK = 'nesta semana. Veja outra semana.';
  /** The second week has one vacancy less than what the cart needs; the others serve it. */
  function fillSecondWeek(quantity: number): void {
    for (const day of store().days.slice(7, 14)) {
      day.windows = day.windows.map((item) => ({ ...item, vacancies: quantity - 1 }));
    }
  }

  it.each([
    [0, '1 arranjo'],
    [1, '1 arranjo'],
    [2, '2 arranjos'],
  ])('HORA-77 says that the week shown is full with %i in the cart', async (quantity, words) => {
    fillSecondWeek(quantity || 1);
    const page = await open(quantity);
    expect(await readText(page)).not.toContain(FULL_WEEK);

    await findOtherDate(page).click();
    await findDay(page, 13).waitFor();

    expect(await readText(page)).toContain(`Não há horários para ${words} ${FULL_WEEK}`);
    expect(await readText(page)).not.toContain('nas datas que a loja atende');

    await findPrevious(page).click();
    await findDay(page, 6).waitFor();

    expect(await readText(page)).not.toContain(FULL_WEEK);
  });

  it('HORA-77 offers no time to use in a full week, and the buttons leave it', async () => {
    fillSecondWeek(2);
    const page = await open(2, { width: 320 });
    await findCep(page).fill('80420000');
    await findUse(page).waitFor();

    await findOtherDate(page).click();
    await findDay(page, 13).waitFor();

    expect(await findUse(page).count()).toBe(0);
    await expectUsable(page, 'a full week at 320 px');
    await findNext(page).click();
    await findDay(page, 20).waitFor();
    expect(await readText(page)).not.toContain(FULL_WEEK);
    await findUse(page).waitFor();
  });
});
