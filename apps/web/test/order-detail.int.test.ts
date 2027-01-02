import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Order } from '../src/app/painel/pedidos/order';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { designOrder } from './fake-orders';

const PATH = '/painel/pedidos/order-1042';

describe('an order', () => {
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

  async function open(order: Partial<Order> = {}, options: PageOptions = {}) {
    api.orders.set('order-1042', { ...designOrder(), ...order });
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH, ...options });
    pages.push(page);
    return page;
  }

  const clean = (text: string) => text.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim();
  const read = async (page: Page) => clean(await page.getByRole('main').innerText());
  const findCard = (page: Page, name: string) =>
    page.getByRole('main').locator('section', {
      has: page.getByRole('heading', { level: 2, name, exact: true }),
    });
  const readCard = async (page: Page, name: string) =>
    clean(await findCard(page, name).innerText());
  const findBack = (page: Page) => page.getByRole('link', { name: 'Voltar aos pedidos' });
  const findTitle = (page: Page) => page.getByRole('heading', { level: 1, name: 'Pedido 1042' });

  it('PEDI-25 shows the order with its date, time and status, and nothing to cancel or print', async () => {
    const page = await open();

    await findTitle(page).waitFor();
    const text = await read(page);
    expect(text).toMatch(/Pedido 1042 sexta, 7 de maio, 10h às 12h/i);
    expect(text).toContain('Confirmado');
    for (const name of ['O que preparar', 'Histórico', 'Destinatário', 'Comprador']) {
      await findCard(page, name).waitFor();
    }
    expect(await readCard(page, 'Destinatário')).toBe(
      'Destinatário Célia Nogueira Rua Fictícia, 85, ap. 32 Batel, Curitiba CEP 80420-000',
    );
    expect(await readCard(page, 'Comprador')).toBe(
      'Comprador Rafael Nogueira (41) 90000-0142 rafael@exemplo.com',
    );
    expect(text).not.toContain('Cancelar pedido');
    expect(text).not.toContain('Imprimir');
  });

  it('PEDI-25 shows the order to the staff too', async () => {
    api.person = STAFF;

    const page = await open();

    await findTitle(page).waitFor();
  });

  it('PEDI-26 shows each card message whole, or that there is none', async () => {
    const [first, second] = designOrder().items;
    const message = `${'Parabéns pelo seu dia! '.repeat(8)}Beijos`.slice(0, 200);
    const page = await open({ items: [{ ...first!, message }, second!] });

    await findTitle(page).waitFor();
    const text = await readCard(page, 'O que preparar');
    expect(text).toContain(`Mensagem do cartão ${message}`);
    expect(text).toContain('Zínias do campo R$ 119,00 Sem mensagem');
  });

  it('PEDI-27 shows the names, prices, fee and total of the purchase', async () => {
    const [first, second] = designOrder().items;
    const page = await open({
      items: [first!, { ...second!, quantity: 2 }],
      totalCents: 44500,
    });

    await findTitle(page).waitFor();
    const text = await readCard(page, 'O que preparar');
    expect(text).toContain('1 × Buquê de astromélias R$ 189,00');
    expect(text).toContain('2 × Zínias do campo R$ 238,00');
    expect(text).toContain('Entrega, Batel R$ 18,00');
    expect(text).toContain('Total pago com Pix R$ 445,00');
  });

  it('PEDI-27 does not call paid the total of an order that waits for payment', async () => {
    const page = await open({ status: 'pending_payment' });

    await findTitle(page).waitFor();
    const text = await readCard(page, 'O que preparar');
    expect(text).toContain('Total R$ 326,00');
    expect(text).not.toContain('pago');
  });

  it('PEDI-28 shows every change with its day, hour and author, the newest first', async () => {
    const page = await open({
      status: 'completed',
      history: [
        { status: 'completed', at: '2027-05-07T14:05:00.000Z', actorName: 'Marina Lopes' },
        { status: 'out_for_delivery', at: '2027-05-07T13:30:00.000Z', actorName: 'Tainá Rocha' },
        { status: 'ready', at: '2027-05-07T13:00:00.000Z', actorName: 'Júlio Peres' },
        // Eleven at night of the day before in the store.
        { status: 'in_preparation', at: '2027-05-07T02:00:00.000Z', actorName: 'Júlio Peres' },
        ...designOrder().history,
      ],
    });

    await findTitle(page).waitFor();
    expect(await readCard(page, 'Histórico')).toBe(
      [
        'Histórico',
        'Pedido concluído sex., 7 de maio, 11h05, por Marina Lopes',
        'Saiu para entrega sex., 7 de maio, 10h30, por Tainá Rocha',
        'Pedido pronto sex., 7 de maio, 10h, por Júlio Peres',
        'Preparo iniciado qui., 6 de maio, 23h, por Júlio Peres',
        'Pagamento confirmado qui., 6 de maio, 13h15',
        'Horário reservado por 20 minutos qui., 6 de maio, 13h12',
        'Pedido criado qui., 6 de maio, 13h12, pela loja online',
      ].join(' '),
    );
  });

  it('PEDI-28 says that a reservation expired', async () => {
    const page = await open({
      status: 'expired',
      history: [
        { status: 'expired', at: '2027-05-06T16:32:00.000Z', actorName: null },
        { status: 'pending_payment', at: '2027-05-06T16:12:00.000Z', actorName: null },
      ],
    });

    await findTitle(page).waitFor();
    expect(await readCard(page, 'Histórico')).toContain('Reserva expirada qui., 6 de maio, 13h32');
  });

  it('PEDI-29 shows who picks it up instead of an address, and no fee', async () => {
    const page = await open({
      fulfillment: 'pickup',
      address: null,
      deliveryFeeCents: 0,
      totalCents: 30800,
    });

    await findTitle(page).waitFor();
    expect(await readCard(page, 'Retirada')).toBe('Retirada Célia Nogueira');
    const text = await read(page);
    expect(text).not.toContain('Destinatário');
    expect(text).not.toContain('Entrega');
    expect(text).not.toContain('R$ 0,00');
    expect(text).toContain('Total pago com Pix R$ 308,00');
  });

  it('PEDI-30 goes back to the list on the date of the order', async () => {
    const page = await open();

    await findBack(page).click();

    await page.waitForURL(`${browser.url}/painel/pedidos?data=2027-05-07`);
  });

  it.each(['pending_payment', 'expired', 'cancelled', 'completed'] as const)(
    'PEDI-32 offers no action on an order in %s',
    async (status) => {
      const page = await open({ status });

      await findTitle(page).waitFor();
      expect(await page.getByRole('main').getByRole('button').count()).toBe(0);
    },
  );

  it('PEDI-97 shows the phone of who receives it, when there is one', async () => {
    const page = await open({ recipient: { name: 'Célia Nogueira', phone: '41900000077' } });

    await findTitle(page).waitFor();
    expect(await readCard(page, 'Destinatário')).toContain('Célia Nogueira (41) 90000-0077');
  });

  it('PEDI-31 shows the page of not found for an order of another store', async () => {
    const page = await browser.openPage({
      ...SIGNED_IN,
      path: '/painel/pedidos/order-of-another-store',
    });
    pages.push(page);

    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor();
    expect(api.received('GET /api/v1/store/orders/order-of-another-store')).toHaveLength(1);
  });

  it.each([320, 390, 1280])('PEDI-25 fits the order at %i px', async (width) => {
    const long = 'Girassolíssimo'.repeat(6);
    const [first, second] = designOrder().items;
    const page = await open(
      {
        items: [
          { ...first!, productName: long, message: long },
          { ...second!, photoUrl: `${api.url}/missing-photo` },
        ],
        buyer: { name: long, phone: '41900000142', email: `${long}@exemplo.com` },
      },
      { width },
    );

    await findTitle(page).waitFor();
    await expectUsable(page, 'order');
    await tabTo(page, findBack(page));
  });
});
