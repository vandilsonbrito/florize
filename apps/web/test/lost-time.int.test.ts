import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { KEYS, ORDERS, visitWithPurchase, type Visit } from './checkout-visit';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

const refused = (code: string) => ({ status: 409, body: { code } });
const FULL = 'Este horário acabou de ser preenchido';

describe('the time that was lost', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.stores.get(SLUG)!.pickupAddress = 'Rua das Camélias, 210';
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function visit(options: Visit = {}): Promise<Page> {
    const page = await visitWithPurchase(browser, options);
    pages.push(page);
    return page;
  }

  /** Pays with the order refused, which leads back to the choice of the time. */
  async function lose(code: string, options: Visit = {}): Promise<Page> {
    const page = await visit(options);
    api.answer(ORDERS, refused(code));
    await findPay(page).click();
    await findAlert(page).waitFor();
    api.followContractOn(ORDERS);
    return page;
  }

  /** As the step of the data leaves it after the refusal. */
  async function openAfter(after: string, width?: number): Promise<Page> {
    const page = await visit({ path: `/horario?aviso=preenchido&depois=${after}`, width });
    await findAlert(page).waitFor();
    return page;
  }

  const findPay = (page: Page) => page.getByRole('button', { name: 'Pagar com Pix' });
  const findAlert = (page: Page) => page.getByRole('main').getByRole('alert');
  const findUse = (page: Page) => page.getByRole('link', { name: 'Usar este horário' });
  const read = async (page: Page, part = page.getByRole('main')) =>
    (await part.innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const readSession = (page: Page, key: string) =>
    page.evaluate((name) => sessionStorage.getItem(name), key);

  it('CHEC-48 shows the screen of the full time, with what is available now', async () => {
    const page = await lose('SLOT_FULL');
    await findUse(page).waitFor();

    const text = await read(page);
    const parts = [
      FULL,
      '2 arranjos no carrinho, R$ 308,00',
      'Sexta, 7 de maio',
      '14h às 16h',
      'Ou outro dia',
      'sex., 7 de maio, das 14h às 16h',
      'Usar este horário',
    ];
    // Each one after the one before.
    let from = 0;
    for (const part of parts) {
      const found = text.indexOf(part, from);
      expect(found, part).toBeGreaterThanOrEqual(0);
      from = found + part.length;
    }
    expect(text).not.toMatch(/Que dia\?|CEP|total/);
  });

  it('CHEC-48 keeps the day close to the cart, as drawn', async () => {
    const page = await openAfter('2027-05-07T10:00');
    await findUse(page).waitFor();

    const cart = (await page.getByText('2 arranjos no carrinho').boundingBox())!;
    const day = (await page.getByRole('heading', { name: 'Sexta, 7 de maio' }).boundingBox())!;

    expect(day.y - (cart.y + cart.height)).toBe(16);
  });

  it('CHEC-49 marks the next time after the refused one and says which', async () => {
    const page = await lose('SLOT_FULL');
    await findUse(page).waitFor();

    expect(await read(page, findAlert(page))).toContain(
      'Escolha outro; seu carrinho está salvo. Já marcamos o próximo com vaga, das 14h às 16h.',
    );
    expect(await read(page)).toContain('5 vagas, selecionado');
    const asked = api.requests.map(({ route }) => route).filter((route) => /availab/.test(route));
    expect(decodeURIComponent(asked.at(-1)!)).toContain('after=2027-05-07T10:00');
  });

  it('CHEC-49 names the day when the next time is on another one', async () => {
    const page = await openAfter('2027-05-07T16:00');
    await findUse(page).waitFor();

    expect(await read(page, findAlert(page))).toContain(
      'Já marcamos o próximo com vaga, sáb., 8 de maio, das 10h às 12h.',
    );
  });

  it('CHEC-50 marks nothing without a later time and lets another day be chosen', async () => {
    const page = await openAfter('2027-06-05T16:00');
    await page.getByRole('heading', { name: 'Ou outro dia' }).waitFor();

    const text = await read(page);
    expect(text).not.toMatch(/Já marcamos|selecionado|Não há horários/);
    expect(await findUse(page).count()).toBe(0);
    await page.getByRole('button', { name: /sex\.\s*7/ }).click();
    await page.getByRole('button', { name: /^14h às 16h/ }).click();
    await findUse(page).waitFor();
  });

  it('CHEC-51 takes the new time to the step of the data, with what was typed', async () => {
    const page = await lose('SLOT_FULL');

    await findUse(page).click();
    await findPay(page).waitFor();

    expect(await read(page)).toContain('sex., 7 de maio, das 14h às 16h');
    expect(await page.getByLabel('Nome de quem recebe').inputValue()).toBe('Célia Nogueira');
    expect(await page.getByLabel('Número', { exact: true }).inputValue()).toBe('85');
  });

  it('CHEC-110 says that the time is not available any more', async () => {
    const page = await lose('SLOT_UNAVAILABLE');

    expect(await read(page, findAlert(page))).toContain('Este horário não está mais disponível');
  });

  it('CHEC-109 says that the payment did not open, and buys again with a new key', async () => {
    const page = await lose('ORDER_EXPIRED');

    const alert = await read(page, findAlert(page));
    expect(alert).toContain('O pagamento não abriu');
    expect(alert).toContain('Nada foi cobrado.');
    expect(await readSession(page, `florize:purchase-key:store-casa-jacinta`)).toBeNull();
    expect(await readSession(page, KEYS.customer)).toContain('Célia Nogueira');
    await findUse(page).click();
    await findPay(page).click();
    await page.waitForURL(/\/pagamento\//);
    const [first, second] = api.received(ORDERS).map(({ headers }) => headers['idempotency-key']);
    expect(second).not.toBe(first);
  });

  it('CHEC-111 suggests no pickup when the store has none', async () => {
    api.stores.get(SLUG)!.pickupAddress = null;

    const page = await lose('SLOT_FULL');

    expect(await read(page, findAlert(page))).not.toMatch(/retir/i);
  });

  it('CHEC-48 shows no notice for an address that was made up', async () => {
    const page = await visit({ path: '/horario?aviso=outro&depois=%26quantity%3D9' });

    await findUse(page).waitFor();

    expect(await findAlert(page).count()).toBe(0);
    expect(api.requests.some(({ route }) => route.includes('after='))).toBe(false);
  });

  it.each([320, 390, 1280])('CHEC-84 fits the lost time at %i px', async (width) => {
    const page = await openAfter('2027-05-07T10:00', width);
    await findUse(page).waitFor();

    await expectUsable(page, 'lost time');
  });
});
