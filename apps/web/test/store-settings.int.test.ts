import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { readDescription } from './forms';

const PATH = '/painel/configuracoes';
const GET_SETTINGS = 'GET /api/v1/store/settings';

describe('the store settings', () => {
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

  async function open(path = PATH): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const readField = (page: Page, label: string) => findField(page, label).inputValue();
  const LABELS = ['Nome da loja', 'Endereço da loja online', 'Telefone', 'Endereço para retirada'];
  const readStoreFields = (page: Page) =>
    Promise.all(LABELS.map((label) => readField(page, label)));

  it('CONF-01 shows the title, the subtitle and the cards', async () => {
    const page = await open();

    const main = page.getByRole('main');
    expect(await main.getByRole('heading', { level: 1 }).innerText()).toBe('Configurações');
    expect(await main.innerText()).toContain('Dados da loja online');
    expect(await main.getByRole('heading', { level: 2 }).allInnerTexts()).toEqual([
      'Loja',
      'Datas dos pedidos',
    ]);
    expect(await main.getByRole('button', { name: 'Salvar alterações' }).isVisible()).toBe(true);
  });

  it('CONF-02 fills the form with the saved values', async () => {
    const page = await open();

    expect(await readStoreFields(page)).toEqual([
      'Casa Jacinta',
      'casa-jacinta',
      '(41) 90000-0210',
      'Rua das Camélias, 210',
    ]);
  });

  it('CONF-02 leaves empty the phone and the address that the store did not give', async () => {
    api.settings = { ...api.settings, phone: null, pickupAddress: null };

    const page = await open();

    expect(await readStoreFields(page)).toEqual(['Casa Jacinta', 'casa-jacinta', '', '']);
  });

  it('CONF-18 starts with the Sao Paulo time zone and 30 days', async () => {
    const page = await open();

    const timezone = findField(page, 'Fuso horário');
    expect(await timezone.inputValue()).toBe('America/Sao_Paulo');
    expect(await timezone.locator('option:checked').innerText()).toBe('São Paulo');
    expect(await timezone.locator('option').count()).toBe(16);
    expect(await readDescription(timezone)).toBe(
      'Escolha a cidade com o mesmo horário da sua loja.',
    );
    expect(await readField(page, 'Limite de dias futuros')).toBe('30');
  });

  it.each(['Telefone', 'Endereço para retirada'])(
    'CONF-09 says which data is public: %s',
    async (label) => {
      const page = await open();

      expect(await readDescription(findField(page, label))).toBe('Fica público na vitrine.');
    },
  );

  it('CONF-13 shows placeholders while loading', async () => {
    const page = await open('/painel/pedidos');
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(GET_SETTINGS, { status: 200, body: api.settings, after });

    await page.getByRole('link', { name: 'Configurações' }).click();

    await page.getByRole('status').getByText('Carregando as configurações').waitFor();
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Configurações');
    expect(await page.getByRole('textbox').count()).toBe(0);
    answer();
    await findField(page, 'Nome da loja').waitFor();
    expect(await page.getByText('Carregando as configurações').count()).toBe(0);
  });

  it('CONF-14 offers to try again without empty fields', async () => {
    api.answer(GET_SETTINGS, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();
    const retry = page.getByRole('button', { name: 'Tentar de novo' });
    await retry.waitFor();
    expect(await page.getByRole('textbox').count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Salvar alterações' }).count()).toBe(0);

    api.answer(GET_SETTINGS, { status: 200, body: api.settings });
    await retry.click();

    await findField(page, 'Nome da loja').waitFor();
    expect(await readField(page, 'Nome da loja')).toBe('Casa Jacinta');
  });

  it('CONF-15 shows the no permission state to staff', async () => {
    api.person = STAFF;

    const page = await open();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe(
      'Só a dona ou o dono pode abrir as configurações',
    );
    expect(api.received(GET_SETTINGS)).toHaveLength(0);
  });
});
