import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import {
  CART,
  DELIVERY,
  KEYS,
  ORDERS,
  STORE,
  TYPED,
  visitWithPurchase,
  type Visit,
} from './checkout-visit';
import { FakeApi } from './fake-api';
import { ORDER_TOKEN } from './fake-orders';
import { SLUG } from './fake-storefront';

describe('paying for the order', () => {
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

  async function open(options: Visit = {}): Promise<Page> {
    const page = await visitWithPurchase(browser, options);
    pages.push(page);
    await findPay(page).waitFor();
    return page;
  }

  const findPay = (page: Page) => page.getByRole('button', { name: 'Pagar com Pix' });
  const findAlert = (page: Page) => page.getByRole('main').getByRole('alert');
  const sent = () => api.received(ORDERS).map(({ body }) => JSON.parse(body) as object);
  const keys = () => api.received(ORDERS).map(({ headers }) => headers['idempotency-key']);
  const waitForPayment = (page: Page) =>
    page.waitForURL(`${browser.url}${STORE}/pagamento/${ORDER_TOKEN}`);

  it('CHEC-13 sends the purchase with every key and goes to the payment', async () => {
    const page = await open();

    await findPay(page).click();
    await waitForPayment(page);

    expect(sent()).toEqual([
      {
        items: [{ productId: 'astromelias', quantity: 2, message: null, seenPriceCents: 15400 }],
        slot: { windowId: 'window-1000', date: '2027-05-07' },
        fulfillment: 'delivery',
        seenFeeCents: 1800,
        buyer: { name: 'Rafael Nogueira', email: 'rafael@exemplo.com', phone: '41900000142' },
        recipient: { name: 'Célia Nogueira', phone: null },
        address: {
          cep: '80420000',
          street: 'Rua Fictícia',
          number: '85',
          complement: null,
          neighborhood: 'Batel',
          city: 'Curitiba',
        },
      },
    ]);
  });

  it('CHEC-04 sends no one else as who receives for "Eu mesmo"', async () => {
    const page = await open({ data: { ...TYPED, isGift: false } });

    await findPay(page).click();
    await waitForPayment(page);

    expect(sent()).toMatchObject([{ recipient: null }]);
  });

  it('CHEC-23 sends a pickup with no address and no fee', async () => {
    const page = await open({
      choice: { ...DELIVERY, method: 'pickup', cep: '', feeCents: null },
    });

    await findPay(page).click();
    await waitForPayment(page);

    expect(sent()).toMatchObject([{ fulfillment: 'pickup', seenFeeCents: 0, address: null }]);
  });

  it('MARC-59 sends the purchase with Enter in a field, with the button beside the form', async () => {
    const page = await open({ width: 1280 });

    await page.getByLabel('Nome completo').press('Enter');

    await waitForPayment(page);
    expect(sent()).toHaveLength(1);
  });

  it('CHEC-34 sends one purchase for two taps, and says that it is opening', async () => {
    const page = await open();
    let release = () => {};
    api.hold = new Promise((resolve) => (release = resolve));

    // Both in the same task, before the page is drawn again.
    await findPay(page).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    const busy = page.getByRole('button', { name: 'Abrindo o pagamento' });
    await busy.waitFor();
    await page.getByLabel('Nome completo').press('Enter');

    expect(await busy.getAttribute('aria-busy')).toBe('true');
    release();
    await waitForPayment(page);
    expect(sent()).toHaveLength(1);
  });

  it('CHEC-34 can be tapped again when the page comes back from the history', async () => {
    const page = await open();
    api.answer(ORDERS, { status: 201, body: { paymentUrl: '#opened' } });
    await findPay(page).click();
    await page.waitForURL(/#opened$/);

    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
    );

    await findPay(page).waitFor();
    expect(await findPay(page).getAttribute('aria-busy')).toBeNull();
  });

  it('CHEC-40 says that the payment did not open and tries again with the same key', async () => {
    const page = await open();
    api.answer(ORDERS, { status: 503, body: { code: 'PAYMENT_PROVIDER_UNAVAILABLE' } });

    await findPay(page).click();
    await findAlert(page).waitFor();

    expect(await findAlert(page).innerText()).toContain('O pagamento não abriu');
    expect(await findAlert(page).innerText()).toContain('Nada foi cobrado.');
    api.followContractOn(ORDERS);
    await findPay(page).click();
    await waitForPayment(page);
    expect(keys()).toHaveLength(2);
    expect(keys()[0]).toBe(keys()[1]);
  });

  it('CHEC-78 tries again with the same key when the answer is lost', async () => {
    const page = await open();
    api.answer(ORDERS, { status: 201, drop: true });

    await findPay(page).click();
    await findAlert(page).waitFor();

    expect(await findAlert(page).innerText()).toContain('Não foi possível criar o pedido agora.');
    api.followContractOn(ORDERS);
    await findPay(page).click();
    await waitForPayment(page);
    expect(new Set(keys()).size).toBe(1);
  });

  it('CHEC-52 CHEC-67 says that there were too many attempts and when to try again', async () => {
    const page = await open();
    api.answer(ORDERS, {
      status: 429,
      headers: { 'Retry-After': '300' },
      body: { code: 'TOO_MANY_ATTEMPTS' },
    });

    await findPay(page).click();
    await findAlert(page).waitFor();

    expect(await findAlert(page).innerText()).toContain(
      'Muitas tentativas. Tente de novo em 5 minutos.',
    );
    const saved = await page.evaluate(
      (keys) => [sessionStorage.getItem(keys.customer), localStorage.getItem(keys.cart)],
      KEYS,
    );
    expect(saved[0]).toContain('Célia Nogueira');
    expect(saved[1]).toContain(CART[0]!.name);
  });

  it('CHEC-09 shows below its field what the api refused, until it is changed', async () => {
    const page = await open();
    api.answer(ORDERS, {
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        fields: [{ path: 'buyer.email', code: 'INVALID_EMAIL' }],
      },
    });
    const email = page.getByLabel('E-mail');

    await findPay(page).click();

    await expect.poll(() => email.getAttribute('aria-invalid')).toBe('true');
    await expectFocusOn(page, email);
    await email.fill('rafael@exemplo.com.br');
    await email.press('Tab');
    await expect.poll(() => email.getAttribute('aria-invalid')).toBeNull();
  });

  it('CHEC-25 points to the choice of the time when the store does not serve it', async () => {
    const page = await open();
    api.answer(ORDERS, { status: 409, body: { code: 'FULFILLMENT_UNAVAILABLE' } });

    await findPay(page).click();
    await findAlert(page).getByRole('link', { name: 'Escolher de novo' }).click();

    await page.waitForURL(`${browser.url}${STORE}/horario`);
  });

  const readAlert = async (page: Page) => {
    await findAlert(page).waitFor();
    return (await findAlert(page).innerText()).replaceAll('\u00a0', ' ');
  };
  const readValues = async (page: Page) =>
    (await page.locator('dl').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const change = (priceChanges: object[], feeChange: object | null, totalCents: number) => ({
    status: 409,
    body: { code: 'PRICES_CHANGED', details: { priceChanges, feeChange, totalCents } },
  });
  const ASTROMELIAS = {
    productId: 'astromelias',
    name: 'Buquê de astromélias',
    seenPriceCents: 15400,
    priceCents: 16000,
  };
  const DEARER = change([ASTROMELIAS], { seenFeeCents: 1800, feeCents: 2500 }, 34500);

  it('CHEC-95 shows each old and new value and the new total', async () => {
    const page = await open();
    api.answer(ORDERS, DEARER);

    await findPay(page).click();

    const alert = await readAlert(page);
    expect(alert).toContain('Os valores mudaram');
    expect(alert).toContain('Buquê de astromélias: de R$ 154,00 para R$ 160,00 cada');
    expect(alert).toContain('Entrega: de R$ 18,00 para R$ 25,00');
    expect(alert).toContain('Novo total: R$ 345,00');
    expect(await readValues(page)).toContain('R$ 320,00\nEntrega\nR$ 25,00\nTotal\nR$ 345,00');
  });

  it('CHEC-97 makes no order with the new total before another tap', async () => {
    const page = await open();
    api.answer(ORDERS, DEARER);

    await findPay(page).click();
    await readAlert(page);
    api.followContractOn(ORDERS);
    await page.waitForTimeout(500);

    expect(sent()).toHaveLength(1);
    expect(page.url()).toBe(`${browser.url}${STORE}/dados`);
  });

  it('CHEC-96 makes the order with the new values on another tap', async () => {
    const page = await open();
    api.answer(ORDERS, DEARER);
    await findPay(page).click();
    await readAlert(page);
    api.followContractOn(ORDERS);

    await findPay(page).click();
    await waitForPayment(page);

    expect(sent()[1]).toMatchObject({ items: [{ seenPriceCents: 16000 }], seenFeeCents: 2500 });
    expect(keys()[1]).not.toBe(keys()[0]);
  });

  it('CHEC-98 lists each arrangement that changed once, with the same total', async () => {
    const line = CART[0]!;
    const page = await open({
      items: [
        { ...line, quantity: 1 },
        { ...line, id: 'line-card', quantity: 1, message: 'Parabéns' },
        { ...line, id: 'line-roses', productId: 'roses', name: 'Rosas', quantity: 1 },
      ],
    });
    const rose = { productId: 'roses', name: 'Rosas', seenPriceCents: 15400, priceCents: 14200 };
    api.answer(ORDERS, change([ASTROMELIAS, ASTROMELIAS, rose], null, 48000));

    await findPay(page).click();

    const alert = await readAlert(page);
    expect(alert.match(/Buquê de astromélias/g)).toHaveLength(1);
    expect(alert).toContain('Rosas: de R$ 154,00 para R$ 142,00 cada');
    expect(alert).not.toContain('Entrega:');
  });

  it('CHEC-99 names what left the sale, with the total without it, and leads to the cart', async () => {
    const page = await open();
    const gone = { productId: 'astromelias', name: 'Buquê de astromélias' };
    api.answer(ORDERS, {
      status: 409,
      body: {
        code: 'PRODUCT_UNAVAILABLE',
        details: { unavailable: [gone, gone], totalCents: 1800 },
      },
    });

    await findPay(page).click();

    const alert = await readAlert(page);
    expect(alert.match(/Buquê de astromélias/g)).toHaveLength(1);
    expect(alert).toContain('Total sem ele: R$ 18,00');
    await findAlert(page).getByRole('link', { name: 'Ir para o carrinho' }).click();
    await page.waitForURL(`${browser.url}${STORE}/carrinho`);
  });

  it.each([320, 390, 1280])('CHEC-84 fits the changed values at %i px', async (width) => {
    const page = await open({ width });
    api.answer(ORDERS, DEARER);

    await findPay(page).click();
    await readAlert(page);

    await expectUsable(page, 'changed values');
  });

  it.each([320, 390, 1280])('CHEC-84 fits a refusal at %i px', async (width) => {
    const page = await open({ width });
    api.answer(ORDERS, { status: 503, body: { code: 'PAYMENT_PROVIDER_UNAVAILABLE' } });

    await findPay(page).click();
    await findAlert(page).waitFor();

    await expectUsable(page, 'payment did not open');
  });
});
