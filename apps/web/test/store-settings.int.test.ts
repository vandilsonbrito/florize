import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { isFocused, readDescription } from './forms';

const PATH = '/painel/configuracoes';
const GET_SETTINGS = 'GET /api/v1/store/settings';
const PUT_SETTINGS = 'PUT /api/v1/store/settings';
const PUT_PUBLICATION = 'PUT /api/v1/store/publication';
const PUBLIC_DATA = 'Fica público na vitrine.';
const DELIVERY_ONLY = 'Só faz entrega? Desligue a retirada em Áreas de entrega.';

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
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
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
      'Aparência da vitrine',
      'Publicação',
    ]);
    expect(await main.getByRole('button', { name: 'Salvar alterações' }).isVisible()).toBe(true);
  });

  it('CONF-02 fills the form with the saved values', async () => {
    api.settings = { ...api.settings, timezone: 'America/Manaus', maxAdvanceDays: 45 };

    const page = await open();

    expect(await readStoreFields(page)).toEqual([
      'Casa Jacinta',
      'casa-jacinta',
      '(41) 90000-0210',
      'Rua das Camélias, 210',
    ]);
    expect(await readField(page, 'Fuso horário')).toBe('America/Manaus');
    expect(await readField(page, 'Limite de dias futuros')).toBe('45');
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

  it.each([
    ['Telefone', PUBLIC_DATA],
    ['Endereço para retirada', `${PUBLIC_DATA} ${DELIVERY_ONLY}`],
  ])('CONF-09 says which data is public: %s', async (label, description) => {
    const page = await open();

    expect(await readDescription(findField(page, label))).toBe(description);
  });

  it('AREA-80 tells who only delivers how to publish, also next to an error', async () => {
    const page = await open();
    await page.setViewportSize({ width: 320, height: 700 });
    const field = findField(page, 'Endereço para retirada');
    const readPageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);

    expect(await page.getByText(DELIVERY_ONLY).isVisible()).toBe(true);
    expect(await readDescription(field)).toContain(DELIVERY_ONLY);
    expect(await readPageWidth()).toBeLessThanOrEqual(320);

    refuse(422, 'VALIDATION_FAILED', { pickupAddress: 'TOO_LONG' });
    await save(page);
    await page.getByText('Use até 200 caracteres.').waitFor();

    expect(await page.getByText(DELIVERY_ONLY).isVisible()).toBe(true);
    expect(await readDescription(field)).toContain(DELIVERY_ONLY);
    expect(await readDescription(field)).toContain('Use até 200 caracteres.');
    expect(await readPageWidth()).toBeLessThanOrEqual(320);
  });

  it('CONF-13 shows placeholders while loading', async () => {
    const page = await open('/painel/pedidos');
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(GET_SETTINGS, { status: 200, body: api.settings, after });

    await page.getByRole('link', { name: 'Configurações' }).click();

    await page.getByRole('status').getByText('Carregando as configurações').waitFor();
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Configurações');
    expect(await page.getByRole('textbox').count()).toBe(0);
    // The blocks in the shape of the three cards: empty, and tall as them.
    const blocks = await page
      .getByRole('main')
      .locator('div:empty')
      .evaluateAll(
        (all) => all.filter((block) => block.getBoundingClientRect().height > 100).length,
      );
    expect(blocks).toBe(3);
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

  const save = (page: Page) => page.getByRole('button', { name: 'Salvar alterações' }).click();
  const readError = (page: Page, label: string) => readDescription(findField(page, label));
  const readSent = () =>
    api.received(PUT_SETTINGS).map(({ body }) => JSON.parse(body) as Record<string, unknown>);
  const refuse = (status: number, code: string, fields: Record<string, string> = {}) =>
    api.answer(PUT_SETTINGS, {
      status,
      body: { code, fields: Object.entries(fields).map(([path, code]) => ({ path, code })) },
    });

  async function fill(page: Page, values: Record<string, string>): Promise<void> {
    for (const [label, value] of Object.entries(values)) await findField(page, label).fill(value);
  }

  it('CONF-03 saves the settings and confirms on the screen', async () => {
    const page = await open();
    await fill(page, {
      'Nome da loja': 'Flores Jacinta',
      'Endereço para retirada': '  Rua das Rosas, 10  ',
      'Limite de dias futuros': '45',
    });
    await findField(page, 'Fuso horário').selectOption('America/Manaus');

    await save(page);

    await page.getByText('Alterações salvas.').waitFor();
    expect(readSent()).toEqual([
      {
        name: 'Flores Jacinta',
        slug: 'casa-jacinta',
        phone: '(41) 90000-0210',
        pickupAddress: '  Rua das Rosas, 10  ',
        timezone: 'America/Manaus',
        maxAdvanceDays: 45,
        brandColor: 'rose',
        logoPhotoId: null,
      },
    ]);
    expect(await readField(page, 'Endereço para retirada')).toBe('Rua das Rosas, 10');
    expect(await readField(page, 'Fuso horário')).toBe('America/Manaus');
    expect(await readField(page, 'Limite de dias futuros')).toBe('45');
  });

  it('CONF-08 shows the saved phone in the format of the design', async () => {
    const page = await open();
    await fill(page, { Telefone: '41 3000 0210' });

    await save(page);

    await page.getByText('Alterações salvas.').waitFor();
    expect(await readField(page, 'Telefone')).toBe('(41) 3000-0210');
  });

  it('CONF-04 ignores clicks while saving', async () => {
    const page = await open();
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(PUT_SETTINGS, { status: 200, body: api.settings, after });

    await save(page);
    const button = page.getByRole('button', { name: 'Salvando' });
    await button.click({ force: true });
    await findField(page, 'Nome da loja').press('Enter');
    answer();

    await page.getByText('Alterações salvas.').waitFor();
    expect(api.received(PUT_SETTINGS)).toHaveLength(1);
  });

  it('CONF-05 shows each error below its field', async () => {
    const page = await open();
    const typed = {
      'Nome da loja': '',
      Telefone: '123',
      'Endereço para retirada': 'a'.repeat(201),
      'Limite de dias futuros': '400',
    };
    await fill(page, typed);
    refuse(422, 'VALIDATION_FAILED', {
      name: 'REQUIRED',
      phone: 'INVALID_PHONE',
      pickupAddress: 'TOO_LONG',
      maxAdvanceDays: 'OUT_OF_RANGE',
    });

    await save(page);

    await page.getByText('Preencha este campo.').waitFor();
    expect(await readError(page, 'Telefone')).toContain('Informe o DDD e o número');
    expect(await readError(page, 'Endereço para retirada')).toContain('Use até 200 caracteres.');
    expect(await readError(page, 'Limite de dias futuros')).toContain('de 1 a 365');
    for (const [label, value] of Object.entries(typed)) {
      expect(await readField(page, label)).toBe(value);
    }
    expect(await isFocused(findField(page, 'Nome da loja'))).toBe(true);
    expect(await page.getByText('Alterações salvas.').count()).toBe(0);
  });

  it('CONF-21 sends a limit that is not a number as 0, and keeps what was typed', async () => {
    const page = await open();
    await fill(page, { 'Limite de dias futuros': 'abc' });
    refuse(422, 'VALIDATION_FAILED', { maxAdvanceDays: 'OUT_OF_RANGE' });

    await save(page);

    await page.getByText('Use um número inteiro de 1 a 365.').waitFor();
    expect(readSent()[0]?.maxAdvanceDays).toBe(0);
    expect(await readField(page, 'Limite de dias futuros')).toBe('abc');
  });

  it('CONF-06 shows that the address is in use', async () => {
    const page = await open();
    await fill(page, { 'Endereço da loja online': 'flores-da-bia' });
    refuse(409, 'SLUG_TAKEN', { slug: 'SLUG_TAKEN' });

    await save(page);
    await page.getByRole('button', { name: 'Trocar endereço' }).click();

    await page.getByText('Este endereço já está em uso. Escolha outro.').waitFor();
    expect(await page.getByRole('alertdialog').count()).toBe(0);
    expect(await readError(page, 'Endereço da loja online')).toBe(
      'Este endereço já está em uso. Escolha outro.',
    );
    expect(await readField(page, 'Endereço da loja online')).toBe('flores-da-bia');
  });

  it('CONF-11 shows the new name in the menu', async () => {
    const page = await open();
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await fill(page, { 'Nome da loja': 'Flores Jacinta' });

    await save(page);

    await page.getByRole('complementary').getByText('Flores Jacinta').waitFor();
    expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  });

  it('CONF-12 keeps what was typed when the api does not answer', async () => {
    const page = await open();
    await fill(page, { 'Nome da loja': 'Flores Jacinta' });
    api.isOff = true;

    await save(page);

    await page.getByText('Não foi possível salvar agora. Tente de novo.').waitFor();
    expect(await readField(page, 'Nome da loja')).toBe('Flores Jacinta');
  });

  it.each([
    ['CONF-46', 'Telefone', 'phone', 'Informe um telefone ou despublique a loja antes.'],
    [
      'CONF-47',
      'Endereço para retirada',
      'pickupAddress',
      'Informe um endereço, desligue a retirada ou despublique a loja antes.',
    ],
  ])('%s explains how to keep the store published', async (_, label, path, text) => {
    api.settings = { ...api.settings, isPublished: true };
    const page = await open();
    await fill(page, { [label]: '' });
    refuse(409, 'STORE_INCOMPLETE', { [path]: 'REQUIRED_TO_PUBLISH' });

    await save(page);

    await page.getByText(text).waitFor();
    expect(await readError(page, label)).toContain(text);
    expect(await readField(page, label)).toBe('');
  });

  const NEW_ADDRESS = 'jacinta-flores';

  async function changeAddress(page: Page) {
    await fill(page, { 'Endereço da loja online': NEW_ADDRESS });
    await save(page);
    const dialog = page.getByRole('alertdialog');
    await dialog.waitFor();
    return dialog;
  }

  it('CONF-42 warns before changing the address', async () => {
    const page = await open();

    const dialog = await changeAddress(page);

    expect(await dialog.getByRole('heading').innerText()).toBe('Trocar o endereço da loja online?');
    expect(await dialog.innerText()).toContain(
      'O link antigo deixa de funcionar na hora e pode ser usado por outra loja.',
    );
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    await dialog.getByRole('button', { name: 'Trocar endereço' }).click();
    await page.getByText('Alterações salvas.').waitFor();
    expect(readSent().map(({ slug }) => slug)).toEqual([NEW_ADDRESS]);
    expect(await page.getByRole('alertdialog').count()).toBe(0);

    // The new address is now the saved one.
    await save(page);
    await expect.poll(() => api.received(PUT_SETTINGS).length).toBe(2);
    expect(await page.getByRole('alertdialog').count()).toBe(0);
  });

  it('CONF-42 does not warn when the address stays', async () => {
    const page = await open();
    await fill(page, { 'Nome da loja': 'Flores Jacinta' });

    await save(page);

    await page.getByText('Alterações salvas.').waitFor();
    expect(await page.getByRole('alertdialog').count()).toBe(0);
  });

  it.each([
    ['the button', (page: Page) => page.getByRole('button', { name: 'Não trocar agora' }).click()],
    ['the Esc key', (page: Page) => page.keyboard.press('Escape')],
  ])('CONF-44 closes the warning without saving, with %s', async (_, giveUp) => {
    const page = await open();
    const dialog = await changeAddress(page);

    await giveUp(page);

    await dialog.waitFor({ state: 'hidden' });
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    expect(await readField(page, 'Endereço da loja online')).toBe(NEW_ADDRESS);
  });

  const publish = (page: Page) => page.getByRole('button', { name: 'Publicar loja' }).click();
  const findCard = (page: Page) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: 'Publicação' }) });
  const refusePublication = (...paths: string[]) =>
    api.answer(PUT_PUBLICATION, {
      status: 409,
      body: {
        code: 'STORE_INCOMPLETE',
        fields: paths.map((path) => ({ path, code: 'REQUIRED_TO_PUBLISH' })),
      },
    });

  it.each([
    [false, 'Loja não publicada', 'Publicar loja'],
    [true, 'Loja publicada', 'Despublicar loja'],
  ])('CONF-24 shows whether the store is published: %s', async (isPublished, title, button) => {
    api.settings = { ...api.settings, isPublished };

    const page = await open();

    const status = findCard(page).getByRole('status');
    expect(await status.locator('strong').innerText()).toBe(title);
    expect(await status.locator('svg').first().isVisible()).toBe(true);
    expect(await status.getByRole('button').innerText()).toBe(button);
  });

  it('CONF-25 publishes and unpublishes the store from the screen', async () => {
    const page = await open();

    await publish(page);
    await findCard(page).getByText('Loja publicada', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Despublicar loja' }).click();
    await findCard(page).getByText('Loja não publicada').waitFor();

    expect(api.received(PUT_PUBLICATION).map(({ body }) => JSON.parse(body) as unknown)).toEqual([
      { isPublished: true },
      { isPublished: false },
    ]);
    expect(await page.getByRole('alertdialog').count()).toBe(0);
  });

  it('CONF-27 CONF-29 CONF-52 shows what is missing in the fields and in the card', async () => {
    api.settings = { ...api.settings, phone: null, pickupAddress: null };
    const page = await open();
    await fill(page, { Telefone: '41 90000-0210' });
    refusePublication('phone', 'pickupAddress');

    await publish(page);

    const phone = 'Informe e salve um telefone para publicar.';
    const address = 'Informe e salve um endereço para retirada antes de publicar.';
    const alert = findCard(page).getByRole('alert');
    await alert.waitFor();
    expect(await alert.getByRole('listitem').allInnerTexts()).toEqual([phone, address]);
    expect(await readError(page, 'Telefone')).toContain(phone);
    expect(await readError(page, 'Endereço para retirada')).toContain(address);
    expect(await readField(page, 'Telefone')).toBe('41 90000-0210');
    expect(await findCard(page).getByText('Loja não publicada').isVisible()).toBe(true);

    // Saving answers the refusal, so it leaves the screen.
    await save(page);
    await page.getByText('Alterações salvas.').waitFor();
    expect(await page.getByText(phone).count()).toBe(0);
  });

  it('CONF-28 points to the delivery areas', async () => {
    const page = await open();
    refusePublication('deliveryMethod');

    await publish(page);

    const alert = findCard(page).getByRole('alert');
    await alert.getByText('Cadastre uma área de entrega ativa para publicar.').waitFor();
    await alert.getByRole('link', { name: 'Ir para Áreas de entrega' }).click();
    await page.waitForURL('**/painel/areas');
  });

  it.each([
    [false, 'Publicar loja', 'publicar', 'Loja não publicada'],
    [true, 'Despublicar loja', 'despublicar', 'Loja publicada'],
  ])(
    'CONF-24 keeps the status when the api does not answer: %s',
    async (isPublished, button, action, title) => {
      api.settings = { ...api.settings, isPublished };
      const page = await open();
      api.isOff = true;

      await page.getByRole('button', { name: button }).click();

      await page.getByText(`Não foi possível ${action} a loja agora. Tente de novo.`).waitFor();
      expect(await findCard(page).getByRole('status').locator('strong').innerText()).toBe(title);
    },
  );

  it('CONF-28 shows the missing delivery area when saving a published store', async () => {
    api.settings = { ...api.settings, isPublished: true };
    const page = await open();
    refuse(409, 'STORE_INCOMPLETE', { deliveryMethod: 'REQUIRED_TO_PUBLISH' });

    await save(page);

    const alert = findCard(page).getByRole('alert');
    await alert
      .getByText('Cadastre uma área de entrega ativa ou despublique a loja antes.')
      .waitFor();
    const link = alert.getByRole('link', { name: 'Ir para Áreas de entrega' });
    expect(await link.getAttribute('href')).toBe('/painel/areas');
    expect(await isFocused(link)).toBe(true);
  });

  it('CONF-12 does not stay silent when saving is refused for a field that is not on screen', async () => {
    const page = await open();
    refuse(409, 'STORE_INCOMPLETE', { somethingNew: 'REQUIRED_TO_PUBLISH' });

    await save(page);

    await page.getByText('Não foi possível salvar agora. Tente de novo.').waitFor();
  });

  it('CONF-27 does not stay silent when publishing is refused for an unknown reason', async () => {
    const page = await open();
    refusePublication('somethingNew');

    await publish(page);

    await findCard(page)
      .getByText('Não foi possível publicar a loja agora. Tente de novo.')
      .waitFor();
  });

  const findStatus = (page: Page) => findCard(page).getByRole('status').locator('strong');
  const waitForStatus = (page: Page, title: string) =>
    findCard(page).getByText(title, { exact: true }).waitFor({ timeout: 5_000 });

  async function goToOrdersAndBack(page: Page): Promise<void> {
    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.waitForURL('**/painel/pedidos');
    await page.goBack();
    await findField(page, 'Nome da loja').waitFor();
    await page.waitForLoadState('networkidle');
  }

  it.each([
    [false, 'Publicar loja', 'Loja publicada'],
    [true, 'Despublicar loja', 'Loja não publicada'],
  ])(
    'CONF-24 shows the current status after going back, having published before: %s',
    async (isPublished, button, title) => {
      api.settings = { ...api.settings, isPublished };
      const page = await open();
      await page.getByRole('button', { name: button }).click();
      await waitForStatus(page, title);

      await goToOrdersAndBack(page);

      expect(await findStatus(page).innerText()).toBe(title);
    },
  );

  it('CONF-24 keeps publishing until the current status arrives', async () => {
    const page = await open();
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(GET_SETTINGS, {
      status: 200,
      body: { ...api.settings, isPublished: true },
      after,
    });

    await publish(page);
    await expect.poll(() => api.received(GET_SETTINGS).length).toBe(2);

    expect(await page.getByRole('button', { name: 'Publicando' }).count()).toBe(1);
    expect(await findStatus(page).innerText()).toBe('Loja não publicada');
    answer();
    await waitForStatus(page, 'Loja publicada');
  });

  /** Two tabs opened with the store unpublished, and then published in the first one. */
  async function publishInAnotherTab(): Promise<Page> {
    const first = await open();
    const second = await open();
    await publish(first);
    await waitForStatus(first, 'Loja publicada');
    return second;
  }

  it('CONF-24 shows the status of another tab after a refusal, keeping what was typed', async () => {
    const page = await publishInAnotherTab();
    await fill(page, { Telefone: '', 'Nome da loja': 'Flores Jacinta' });
    refuse(409, 'STORE_INCOMPLETE', { phone: 'REQUIRED_TO_PUBLISH' });

    await save(page);

    await waitForStatus(page, 'Loja publicada');
    expect(await readError(page, 'Telefone')).toContain('despublique a loja antes');
    expect(await readField(page, 'Telefone')).toBe('');
    expect(await readField(page, 'Nome da loja')).toBe('Flores Jacinta');
  });

  it('CONF-24 shows the status of another tab after saving', async () => {
    const page = await publishInAnotherTab();

    await save(page);

    await waitForStatus(page, 'Loja publicada');
  });

  it('CONF-42 does not warn about an address that another tab changed', async () => {
    const page = await open();
    // The other tab changes the address, and this one learns it from a refusal.
    api.settings = { ...api.settings, slug: NEW_ADDRESS, isPublished: true };
    await fill(page, { Telefone: '' });
    refuse(409, 'STORE_INCOMPLETE', { phone: 'REQUIRED_TO_PUBLISH' });
    await save(page);
    await waitForStatus(page, 'Loja publicada');
    expect(await readField(page, 'Endereço da loja online')).toBe(NEW_ADDRESS);
    api.followContractOn(PUT_SETTINGS);
    await fill(page, { Telefone: '41900000210' });

    await save(page);

    await page.getByText('Alterações salvas.').waitFor();
    expect(await page.getByRole('alertdialog').count()).toBe(0);
  });

  it('CONF-03 keeps what is typed while saving, and normalizes what was not touched', async () => {
    const page = await open();
    await fill(page, { 'Nome da loja': 'Flores Um', 'Endereço para retirada': '  Rua Nova, 1  ' });
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await save(page);
    await page.getByRole('button', { name: 'Salvando' }).waitFor();
    await fill(page, { 'Nome da loja': 'Flores Dois', Telefone: '4130000210' });
    answer();

    await page.getByText('Alterações salvas.').waitFor();
    expect(await readField(page, 'Nome da loja')).toBe('Flores Dois');
    expect(await readField(page, 'Telefone')).toBe('4130000210');
    expect(await readField(page, 'Endereço para retirada')).toBe('Rua Nova, 1');
  });
});
