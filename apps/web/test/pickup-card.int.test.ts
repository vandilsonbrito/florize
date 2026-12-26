import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';

const PATH = '/painel/areas';
const GET_PICKUP = 'GET /api/v1/store/pickup';
const PUT_PICKUP = 'PUT /api/v1/store/pickup';
const NOTICE = 'Com a retirada ligada, o endereço aparece na página da loja.';
const NOT_SAVED = 'A mudança na retirada não foi salva';

describe('the pickup of the store', () => {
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

  async function open(width = 1280): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH, width });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findCard = (page: Page) =>
    page
      .getByRole('main')
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Retirada na loja' }) });
  const findSwitch = (page: Page) =>
    findCard(page).getByRole('switch', { name: 'Retirada na loja' });
  const findAlert = (page: Page) => findCard(page).getByRole('alert');
  const turnedOff = () => {
    api.pickup.isEnabled = false;
  };

  it('AREA-27 shows the saved address and the switch with its position', async () => {
    const page = await open();

    await findSwitch(page).filter({ hasText: 'Ligado' }).waitFor();

    expect(await findCard(page).innerText()).toContain('Rua das Camélias, 210, Batel');
    await expectUsable(page, 'pickup on');
  });

  it('AREA-27 shows a pickup that is off', async () => {
    turnedOff();

    const page = await open();

    await findSwitch(page).filter({ hasText: 'Desligado' }).waitFor();
    expect(await findSwitch(page).getAttribute('aria-checked')).toBe('false');
  });

  it('AREA-77 says that the address appears on the page of the store', async () => {
    const page = await open();

    await findSwitch(page).waitFor();

    expect(await findCard(page).innerText()).toContain(NOTICE);
  });

  it.each([
    ['AREA-28 turns the pickup on', false, true, 'Ligado'],
    ['AREA-27 turns the pickup off', true, false, 'Desligado'],
  ])('%s', async (_case, before, isEnabled, text) => {
    api.pickup.isEnabled = before;
    const page = await open();

    await findSwitch(page).click();

    await findSwitch(page).filter({ hasText: text }).waitFor();
    await expect.poll(() => api.received(PUT_PICKUP).length).toBe(1);
    expect(JSON.parse(api.received(PUT_PICKUP)[0]!.body)).toEqual({ isEnabled });
    await page.reload();
    await findSwitch(page).filter({ hasText: text }).waitFor();
    expect(await findAlert(page).count()).toBe(0);
  });

  it('AREA-32 says that the address is missing, and leads to the settings', async () => {
    api.pickup.address = null;

    const page = await open();
    await findSwitch(page).waitFor();

    expect(await findCard(page).innerText()).toContain(
      'Falta o endereço de retirada. Sem ele, a retirada não conta como forma de entrega.',
    );
    const link = findCard(page).getByRole('link', { name: 'Cadastrar em Configurações' });
    expect(await link.getAttribute('href')).toBe('/painel/configuracoes');
    await expectUsable(page, 'pickup without address');
  });

  it('AREA-32 says nothing is missing when there is an address', async () => {
    const page = await open();
    await findSwitch(page).waitFor();

    expect(await findCard(page).innerText()).not.toContain('Falta o endereço');
  });

  it('AREA-66 keeps on the only way to receive of a published store, and says why', async () => {
    api.settings.isPublished = true;
    api.areas = [];
    const page = await open();

    await findSwitch(page).click();

    await findAlert(page).filter({ hasText: NOT_SAVED }).waitFor();
    expect(await findAlert(page).innerText()).toContain(
      'Ligue uma área de entrega ou despublique a loja antes de desligar a retirada.',
    );
    expect(await findSwitch(page).innerText()).toBe('Ligado');
    await expectUsable(page, 'refused pickup');
  });

  it('AREA-67 keeps off a pickup without address, and links to the settings', async () => {
    api.settings.isPublished = true;
    api.pickup = { isEnabled: false, address: null };
    const page = await open();

    await findSwitch(page).click();

    await findAlert(page).filter({ hasText: NOT_SAVED }).waitFor();
    expect(await findAlert(page).innerText()).toContain('Falta o endereço de retirada.');
    const link = findAlert(page).getByRole('link', { name: 'Ir para Configurações' });
    expect(await link.getAttribute('href')).toBe('/painel/configuracoes');
    expect(await findSwitch(page).innerText()).toBe('Desligado');
  });

  it.each([
    ['fails', { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } }],
    ['gets no answer', { status: 0, drop: true }],
  ])('AREA-52 turns the switch back when the change %s', async (_case, answer) => {
    api.answer(PUT_PICKUP, answer);
    const page = await open();

    await findSwitch(page).click();

    await findAlert(page).filter({ hasText: NOT_SAVED }).waitFor();
    expect(await findAlert(page).innerText()).toContain('Não foi possível mudar a retirada agora.');
    expect(await findSwitch(page).innerText()).toBe('Ligado');
  });

  it('AREA-27 says that the pickup did not load, and tries again', async () => {
    api.answer(GET_PICKUP, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } });
    const page = await open();
    await findAlert(page).filter({ hasText: 'Não foi possível carregar a retirada' }).waitFor();
    expect(await findSwitch(page).count()).toBe(0);

    api.followContractOn(GET_PICKUP);
    await findCard(page).getByRole('button', { name: 'Tentar de novo' }).click();

    await findSwitch(page).filter({ hasText: 'Ligado' }).waitFor();
  });

  it('AREA-27 fits in a narrow window', async () => {
    const page = await open(320);
    await findSwitch(page).waitFor();

    await expectUsable(page, 'narrow pickup');
  });
});
