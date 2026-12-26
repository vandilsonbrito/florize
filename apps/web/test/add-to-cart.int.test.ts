import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/produtos/astromelias`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const LIMIT = 'Cada pedido leva até 20 arranjos.';

const line = (changes: object = {}) => ({
  id: 'line-1',
  productId: 'astromelias',
  name: 'Buquê de astromélias',
  quantity: 1,
  message: '',
  seenPriceCents: 18900,
  ...changes,
});

describe('adding an arrangement to the cart', () => {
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

  async function open(path = PATH, saved: object[] = []): Promise<Page> {
    const value = JSON.stringify({ version: 1, items: saved });
    const page = await browser.openPage({
      path,
      width: 390,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
    });
    pages.push(page);
    // The button waits for the cart to be read.
    await page.getByRole('button', { name: /R\$/, disabled: false }).waitFor();
    return page;
  }

  const readCart = async (page: Page) => {
    const text = await page.evaluate((key) => localStorage.getItem(key)!, CART_KEY);
    return (JSON.parse(text) as { items: ReturnType<typeof line>[] }).items;
  };
  const findMain = (page: Page) => page.getByRole('main');
  const findMore = (page: Page) => page.getByRole('button', { name: 'Aumentar' });
  const findLess = (page: Page) => page.getByRole('button', { name: 'Diminuir' });
  const readQuantity = (page: Page) => page.locator('output').innerText();
  const findMessage = (page: Page) => page.getByRole('textbox');
  const findAdd = (page: Page) =>
    page.getByRole('button', { name: /^(Adicionar ao carrinho|Salvar alterações), R\$/ });
  const readButton = async (page: Page) => (await findAdd(page).innerText()).replace(/\s+/g, ' ');

  async function add(page: Page): Promise<void> {
    await findAdd(page).click();
    await page.waitForURL(/\/carrinho/);
  }

  it('VITR-22 starts with 1 and does not go below it', async () => {
    const page = await open();

    expect(await readQuantity(page)).toBe('1');
    expect(await findLess(page).getAttribute('aria-disabled')).toBe('true');
    await findLess(page).click({ force: true });

    expect(await readQuantity(page)).toBe('1');
  });

  it('VITR-23 shows on the button the price times the quantity', async () => {
    const page = await open();
    expect(await readButton(page)).toBe('Adicionar ao carrinho, R$ 189,00');

    await findMore(page).click();
    expect(await readButton(page)).toBe('Adicionar ao carrinho, R$ 378,00');
    await findLess(page).click();

    expect(await readButton(page)).toBe('Adicionar ao carrinho, R$ 189,00');
  });

  it('VITR-24 does not let the quantity pass 20 arrangements with the cart', async () => {
    const page = await open(PATH, [line({ productId: 'tulipas', quantity: 18 })]);
    expect(await findMain(page).getByText(LIMIT).count()).toBe(0);

    await findMore(page).click();
    expect(await findMore(page).getAttribute('aria-disabled')).toBe('true');
    await findMore(page).click({ force: true });

    expect(await readQuantity(page)).toBe('2');
    await findMain(page).getByRole('status').filter({ hasText: LIMIT }).waitFor();
  });

  it('VITR-25 VITR-26 counts what is left and keeps only the first 200', async () => {
    const page = await open();
    const counter = (left: string) => findMain(page).getByText(`${left} de 200 caracteres`);

    await counter('Restam 200').waitFor();
    await findMessage(page).fill('a'.repeat(64));
    await counter('Restam 136').waitFor();
    await findMessage(page).fill(`${'🌷'.repeat(199)}ab`);

    await counter('Restam 0').waitFor();
    expect(await findMessage(page).inputValue()).toBe(`${'🌷'.repeat(199)}a`);
  });

  it('VITR-27 VITR-28 saves the item without a message and opens the cart', async () => {
    const page = await open();
    await findMore(page).click();
    await findMessage(page).fill('   ');

    await add(page);

    expect(page.url()).toBe(`${browser.url}${STORE}/carrinho?de=astromelias`);
    expect(await readCart(page)).toEqual([line({ id: expect.any(String), quantity: 2 })]);
  });

  it('VITR-29 adds nothing past 20 arrangements and says so', async () => {
    const full = [line({ productId: 'tulipas', quantity: 20 })];
    const page = await open(PATH, full);

    await findAdd(page).click();

    await findMain(page).getByRole('alert').filter({ hasText: LIMIT }).waitFor();
    expect(await readCart(page)).toEqual(full);
    expect(page.url()).toBe(`${browser.url}${PATH}`);
  });

  it.each([
    ['VITR-72 sums into the line with the same message', 'Parabéns', [3]],
    ['VITR-73 opens another line for another message', 'Saudade', [2, 1]],
  ])('%s', async (_case, message, quantities) => {
    const page = await open(PATH, [line({ message: 'Parabéns', quantity: 2 })]);
    await findMessage(page).fill(message);

    await add(page);

    expect((await readCart(page)).map((item) => item.quantity)).toEqual(quantities);
  });

  it('VITR-74 saves one message for all the arrangements of a line', async () => {
    const page = await open();
    await findMore(page).click();
    await findMessage(page).fill('Parabéns');

    await add(page);

    expect(await readCart(page)).toEqual([
      line({ id: expect.any(String), quantity: 2, message: 'Parabéns' }),
    ]);
  });

  it('VITR-46 keeps the message out of addresses and requests', async () => {
    const page = await open();
    const sent: string[] = [];
    page.on('request', (request) =>
      sent.push(`${decodeURIComponent(request.url())} ${request.postData() ?? ''}`),
    );
    await findMessage(page).fill('segredo do cartão');

    await add(page);
    // The cart asks for the prices after it opens, and that request must be read too.
    const hasCheck = () => api.requests.some(({ route }) => route.includes('?ids='));
    await expect.poll(hasCheck, { timeout: 10_000 }).toBe(true);

    const received = api.requests.map((request) => `${request.route} ${request.body}`);
    expect(sent.length).toBeGreaterThan(0);
    expect([page.url(), ...sent, ...received].join()).not.toContain('segredo');
  });

  describe('editing an item', () => {
    const EDIT = `${PATH}?item=line-1`;
    const written = line({ message: 'Parabéns', quantity: 2 });

    it('VITR-76 opens with the quantity and the message of the item', async () => {
      const page = await open(EDIT, [written]);

      expect(await readQuantity(page)).toBe('2');
      expect(await findMessage(page).inputValue()).toBe('Parabéns');
      expect(await readButton(page)).toBe('Salvar alterações, R$ 378,00');
    });

    it('VITR-75 opens with the quantity and no message to write one', async () => {
      const page = await open(EDIT, [line({ quantity: 3 })]);

      expect(await readQuantity(page)).toBe('3');
      expect(await findMessage(page).inputValue()).toBe('');
    });

    it('VITR-77 saves on the same line and goes back to the cart', async () => {
      const page = await open(EDIT, [written]);
      await findMore(page).click();
      await findMessage(page).fill('Com amor');

      await add(page);

      expect(page.url()).toBe(`${browser.url}${STORE}/carrinho`);
      expect(await readCart(page)).toEqual([line({ message: 'Com amor', quantity: 3 })]);
    });

    it('VITR-77 does not count the edited line twice for the limit', async () => {
      const page = await open(EDIT, [
        line({ quantity: 2 }),
        line({ id: 'line-2', productId: 'tulipas', quantity: 17 }),
      ]);

      await findMore(page).click();

      expect(await readQuantity(page)).toBe('3');
      expect(await findMore(page).getAttribute('aria-disabled')).toBe('true');
    });

    it('VITR-78 joins it with the line that has the same message', async () => {
      const page = await open(EDIT, [written, line({ id: 'line-2', message: 'Saudade' })]);
      await findMessage(page).fill('Saudade');

      await add(page);

      expect(await readCart(page)).toEqual([line({ message: 'Saudade', quantity: 3 })]);
    });

    it('VITR-79 changes nothing when the person leaves without saving', async () => {
      const page = await open(EDIT, [written]);
      await findMore(page).click();
      await findMessage(page).fill('Outra');

      await page.getByRole('link', { name: 'Voltar para a loja' }).click();
      await page.waitForURL(`${browser.url}${STORE}`);

      expect(await readCart(page)).toEqual([written]);
    });

    it.each([
      ['a line that is gone', `${PATH}?item=gone`],
      ['a line of another arrangement', `${STORE}/produtos/tulipas?item=line-1`],
    ])('VITR-77 opens the arrangement as new for %s', async (_case, path) => {
      const page = await open(path, [written]);

      expect(await readQuantity(page)).toBe('1');
      expect(await findMessage(page).inputValue()).toBe('');
      expect(await readButton(page)).toMatch(/^Adicionar ao carrinho/);
    });

    it.each([
      ['adding an arrangement', PATH, []],
      ['saving the card of an item', EDIT, [written]],
    ])(
      'VITR-55 takes the focus to the title of the cart after %s, with the keyboard',
      async (_after, path, saved) => {
        const page = await open(path, saved);
        const submit = page.getByRole('button', { name: /R\$/, disabled: false });

        await submit.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('list', { name: 'Itens do carrinho' }).waitFor();

        await expectFocusOn(page, page.getByRole('heading', { level: 1 }));
      },
    );
  });

  describe('a second tap before the cart opens', () => {
    const tapTwice = [
      ['two taps', async (page: Page) => (await findAdd(page).click(), findAdd(page).click())],
      [
        'Enter twice',
        async (page: Page) => {
          await findAdd(page).focus();
          await page.keyboard.press('Enter');
          await page.keyboard.press('Enter');
        },
      ],
    ] as const;

    it.each(tapTwice)('VITR-28 adds only once with %s on a slow network', async (_how, tap) => {
      const page = await open();
      let release = () => {};
      api.hold = new Promise<void>((resolve) => (release = resolve));

      await tap(page);
      expect((await readCart(page)).map((item) => item.quantity)).toEqual([1]);
      api.hold = undefined;
      release();

      await page.waitForURL(/\/carrinho/);
    });

    const goBack = [
      ['the arrow', (page: Page) => page.getByRole('link', { name: 'Voltar' }).click()],
      ['the browser', (page: Page) => page.goBack()],
    ] as const;

    it.each(goBack)('VITR-28 adds again for who comes back with %s', async (_how, back) => {
      const page = await open();
      await add(page);
      await back(page);
      await page.getByRole('button', { name: /R\$/, disabled: false }).waitFor();

      await add(page);

      expect((await readCart(page)).map((item) => item.quantity)).toEqual([2]);
    });
  });
});
