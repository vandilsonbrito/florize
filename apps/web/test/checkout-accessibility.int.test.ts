import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { DELIVERY, ORDERS, STORE, TYPED, visitWithPurchase, type Visit } from './checkout-visit';
import { FakeApi } from './fake-api';
import { ORDER_TOKEN, PAYMENT } from './fake-orders';
import { SLUG } from './fake-storefront';

// 320 px is the narrowest window of the project, below the narrowest one of the design.
const WIDTHS = [320, 390, 1280];
const PAYMENT_PATH = `${STORE}/pagamento/${ORDER_TOKEN}`;
const PAYMENT_ROUTE = `GET /api/v1/order-links/${ORDER_TOKEN}/payment`;
const LONG = 'Maria'.repeat(20);

const conflict = (code: string, details?: object) => ({ status: 409, body: { code, details } });
/** Each refusal that stays in the step of the data, with what its notice says. */
const REFUSALS = [
  [
    'Os valores mudaram',
    conflict('PRICES_CHANGED', {
      priceChanges: [
        { productId: 'astromelias', name: LONG, seenPriceCents: 15400, priceCents: 16000 },
      ],
      feeChange: { seenFeeCents: 1800, feeCents: 2500 },
      totalCents: 34500,
    }),
  ],
  [
    'Total sem ele',
    conflict('PRODUCT_UNAVAILABLE', {
      unavailable: [{ productId: 'astromelias', name: LONG }],
      totalCents: 1800,
    }),
  ],
  ['Escolher de novo', conflict('FULFILLMENT_UNAVAILABLE')],
  ['O pagamento não abriu', { status: 503, body: { code: 'PAYMENT_PROVIDER_UNAVAILABLE' } }],
  [
    'Muitas tentativas',
    { status: 429, headers: { 'Retry-After': '300' }, body: { code: 'TOO_MANY_ATTEMPTS' } },
  ],
  ['Não foi possível criar o pedido', { status: 500 }],
] as const;

describe('the three screens of the purchase, from 320 to 1,280 px', () => {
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

  async function visit(options: Visit): Promise<Page> {
    const page = await visitWithPurchase(browser, options);
    pages.push(page);
    return page;
  }

  async function openPayment(width: number): Promise<Page> {
    const page = await browser.openPage({ path: PAYMENT_PATH, width });
    pages.push(page);
    return page;
  }

  const findPay = (page: Page) => page.getByRole('button', { name: 'Pagar com Pix' });
  const findAlert = (page: Page) => page.getByRole('main').getByRole('alert');
  const findHeading = (page: Page, name: string) => page.getByRole('heading', { name });

  it.each(WIDTHS)('CHEC-84 the step of the data is usable at %i px', async (width) => {
    for (const isPaymentSimulated of [true, false]) {
      api.stores.get(SLUG)!.isPaymentSimulated = isPaymentSimulated;
      const page = await visit({ width });
      await findPay(page).waitFor();
      await expectUsable(page, `filled, simulated ${isPaymentSimulated}`);
    }

    // With the address typed by hand and every error below its field.
    const empty = await visit({
      width,
      choice: { ...DELIVERY, address: null },
      data: {
        ...TYPED,
        buyer: { name: '', email: '', phone: '' },
        recipient: { name: '', phone: '123' },
        address: { ...TYPED.address, number: '' },
      },
    });
    await findPay(empty).click();
    await expect.poll(() => empty.locator('[aria-invalid="true"]').count()).toBeGreaterThan(5);
    await expectUsable(empty, 'errors');
  });

  it.each(WIDTHS)('CHEC-84 every refusal of the step is usable at %i px', async (width) => {
    const page = await visit({ width });
    for (const [text, answer] of REFUSALS) {
      api.answer(ORDERS, answer);
      await findPay(page).click();
      await findAlert(page).filter({ hasText: text }).waitFor();
      await expectUsable(page, text);
    }
  });

  it.each(WIDTHS)('CHEC-84 every lost time is usable at %i px', async (width) => {
    for (const notice of ['preenchido', 'indisponivel', 'pagamento']) {
      // With a next time marked, and with none after the refused one.
      for (const after of ['2027-05-07T10:00', '2027-06-05T16:00']) {
        const page = await visit({
          width,
          path: `/horario?aviso=${notice}&depois=${after}`,
        });
        await findAlert(page).waitFor();
        await findHeading(page, 'Ou outro dia').waitFor();
        await expectUsable(page, `${notice} after ${after}`);
      }
    }
  });

  it.each(WIDTHS)('CHEC-84 the payment that waits is usable at %i px', async (width) => {
    const page = await openPayment(width);
    await page.getByRole('timer').waitFor();
    await expectUsable(page, 'waiting');

    api.answer(PAYMENT_ROUTE, { status: 200, body: { ...PAYMENT, paymentEndsAt: null } });
    const noPage = await openPayment(width);
    await findHeading(noPage, 'Aguardando o pagamento').waitFor();
    await expectUsable(noPage, 'no page of payment');
  });

  it.each(WIDTHS)('CHEC-84 the failure to ask again is usable at %i px', async (width) => {
    const page = await openPayment(width);
    await page.getByRole('timer').waitFor();
    api.answer(PAYMENT_ROUTE, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } });

    // The page asks again after 10 seconds.
    await findAlert(page)
      .filter({ hasText: 'Não foi possível atualizar' })
      .waitFor({ timeout: 15_000 });
    await expectUsable(page, 'failure');
  });

  it.each(WIDTHS)('CHEC-84 the expired reservation is usable at %i px', async (width) => {
    for (const isSimulated of [true, false]) {
      api.payments.set(ORDER_TOKEN, { ...PAYMENT, status: 'expired', isSimulated });
      const page = await openPayment(width);
      await findHeading(page, 'Sua reserva de 20 minutos terminou').waitFor();
      await expectUsable(page, `expired, simulated ${isSimulated}`);
    }
  });

  it.each(WIDTHS)(
    'CHEC-84 buys and leaves the expired page by keyboard at %i px',
    async (width) => {
      const page = await visit({ width });
      await findPay(page).waitFor();

      await tabTo(page, findPay(page), 40);
      await page.keyboard.press('Enter');
      await page.waitForURL(`${browser.url}${PAYMENT_PATH}`);

      api.payments.set(ORDER_TOKEN, { ...PAYMENT, status: 'expired' });
      await page.reload();
      await findHeading(page, 'Sua reserva de 20 minutos terminou').waitFor();
      await tabTo(page, page.getByRole('link', { name: 'Escolher horário de novo' }));
      await page.keyboard.press('Enter');
      await page.waitForURL(`${browser.url}${STORE}/horario`);
    },
  );
});
