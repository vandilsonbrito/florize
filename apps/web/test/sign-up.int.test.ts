import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, WITHOUT_STORE } from './fake-api';
import { isFocused, readDescription, waitForForm } from './forms';

const SIGN_UP = 'POST /api/v1/signup';
const CREATE_STORE = 'POST /api/v1/stores';
const EMAIL_TAKEN = 'Já existe uma conta com este e-mail.';
const SLUG_TAKEN = 'Este endereço já está em uso. Escolha outro.';

const VALUES = {
  'Nome da loja': 'Casa Jacinta',
  'Endereço da loja online': 'casa-jacinta',
  'Seu nome': 'Marina Lopes',
  'E-mail': 'marina@exemplo.com',
  Senha: ' dez letras ',
};
type Label = keyof typeof VALUES;
const LABELS = Object.keys(VALUES) as Label[];

describe('/cadastro', () => {
  const api = new FakeApi();
  let browser: TestBrowser;

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => api.reset());

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function openForm(options: PageOptions = {}): Promise<Page> {
    const page = await browser.openPage({ path: '/cadastro', ...options });
    await waitForForm(page);
    return page;
  }

  const find = (page: Page, label: Label) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page) => page.locator('button[type="submit"]');
  const readPath = (page: Page) => new URL(page.url()).pathname;
  const readValues = (page: Page) =>
    Promise.all(LABELS.map((label) => find(page, label).inputValue()));

  async function fillAndSend(page: Page, labels: Label[] = LABELS): Promise<void> {
    for (const label of labels) await find(page, label).fill(VALUES[label]);
    await page.getByRole('button', { name: 'Criar loja' }).click();
  }

  /** The api refuses the values, with these fields to fix. */
  function refuse(status: number, code: string, fields: { path: string; code: string }[]): void {
    api.answer(SIGN_UP, { status, body: { code, message: 'No', fields } });
  }

  it('AUTH-01 shows the five fields empty', async () => {
    const page = await openForm();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Cadastrar minha loja');
    expect(await page.locator('label').allInnerTexts()).toEqual(LABELS);
    expect(await readValues(page)).toEqual(['', '', '', '', '']);
    expect(await readDescription(find(page, 'Senha'))).toBe('Pelo menos 10 caracteres.');
    expect(await find(page, 'Senha').getAttribute('autocomplete')).toBe('new-password');
    expect(await find(page, 'Senha').getAttribute('type')).toBe('password');
  });

  it('AUTH-02 shows the end of the link of the store while the person types', async () => {
    const page = await openForm();
    const slug = find(page, 'Endereço da loja online');
    expect(await readDescription(slug)).toBe('É o final do link da vitrine: /loja/');

    await slug.pressSequentially('casa-jacinta');

    expect(await readDescription(slug)).toBe('É o final do link da vitrine: /loja/casa-jacinta');
  });

  it('AUTH-03 AUTH-05 sends the store and the person, and opens the schedule', async () => {
    const page = await openForm();

    await fillAndSend(page);

    await page.waitForURL('**/painel/agenda');
    expect(api.received(SIGN_UP).map(({ body }) => JSON.parse(body) as unknown)).toEqual([
      {
        storeName: 'Casa Jacinta',
        slug: 'casa-jacinta',
        name: 'Marina Lopes',
        email: 'marina@exemplo.com',
        password: ' dez letras ',
      },
    ]);
  });

  it('AUTH-06 shows what is wrong below each field, all at once, and goes to the first', async () => {
    refuse(422, 'VALIDATION_FAILED', [
      { path: 'storeName', code: 'REQUIRED' },
      { path: 'slug', code: 'INVALID_SLUG' },
      { path: 'name', code: 'TOO_LONG' },
      { path: 'email', code: 'INVALID_EMAIL' },
      { path: 'password', code: 'TOO_SHORT' },
    ]);
    const page = await openForm();

    await findButton(page).click();

    await expect.poll(() => isFocused(find(page, 'Nome da loja'))).toBe(true);
    const errors: Record<Label, string> = {
      'Nome da loja': 'Preencha este campo.',
      'Endereço da loja online': 'Use de 3 a 50 caracteres: letras minúsculas sem acento',
      'Seu nome': 'Use até 80 caracteres.',
      'E-mail': 'Confira o e-mail.',
      Senha: 'Use pelo menos 10 caracteres.',
    };
    for (const label of LABELS) {
      expect(await readDescription(find(page, label)), label).toContain(errors[label]);
    }
    expect(readPath(page)).toBe('/cadastro');
  });

  it('AUTH-07 shows that the address is in use, and keeps the other fields', async () => {
    refuse(409, 'SLUG_TAKEN', [{ path: 'slug', code: 'SLUG_TAKEN' }]);
    const page = await openForm();

    await fillAndSend(page);

    const slug = find(page, 'Endereço da loja online');
    await expect.poll(() => isFocused(slug)).toBe(true);
    expect(await readDescription(slug)).toContain(SLUG_TAKEN);
    expect(await readValues(page)).toEqual(Object.values(VALUES));
    expect(await page.getByText(EMAIL_TAKEN).count()).toBe(0);
    expect(await page.getByRole('link', { name: 'Recuperar a senha' }).count()).toBe(0);
  });

  it.each([
    ['Entrar', '/entrar'],
    ['Recuperar a senha', '/recuperar-senha'],
  ])('AUTH-59 shows both errors, and leads from the e-mail to "%s"', async (name, path) => {
    refuse(409, 'SLUG_TAKEN', [
      { path: 'slug', code: 'SLUG_TAKEN' },
      { path: 'email', code: 'EMAIL_TAKEN' },
    ]);
    const page = await openForm();

    await fillAndSend(page);

    const link = page.getByRole('link', { name, exact: true });
    await link.waitFor();
    expect(await readDescription(find(page, 'E-mail'))).toBe(EMAIL_TAKEN);
    expect(await readDescription(find(page, 'Endereço da loja online'))).toContain(SLUG_TAKEN);
    await link.click();
    await expect.poll(() => readPath(page)).toBe(path);
  });

  it('AUTH-11 shows "Salvando" and ignores other clicks while it sends', async () => {
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(SIGN_UP, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' }, after });
    const page = await openForm();
    await fillAndSend(page);
    await page.getByRole('button', { name: 'Salvando' }).waitFor();

    // Without `force`, Playwright would wait for the button to be ready.
    await findButton(page).click({ force: true });
    await find(page, 'Senha').press('Enter');
    answer();

    await page.getByRole('button', { name: 'Criar loja' }).waitFor();
    expect(api.received(SIGN_UP)).toHaveLength(1);
  });

  it('AUTH-56 asks to try again, without a technical text, and keeps the fields', async () => {
    api.isOff = true;
    const page = await openForm();

    await fillAndSend(page);

    await page.getByText('Não foi possível criar a loja agora. Tente de novo.').waitFor();
    expect(await readValues(page)).toEqual(Object.values(VALUES));
  });

  it('AUTH-13 opens /entrar with "Já tenho conta"', async () => {
    const page = await openForm();

    await page.getByRole('link', { name: 'Já tenho conta' }).click();

    await expect.poll(() => readPath(page)).toBe('/entrar');
  });

  it('keeps what was typed before the page is ready, and shows it in the help', async () => {
    let load = () => {};
    const scriptsAfter = new Promise<void>((resolve) => (load = resolve));
    const page = await browser.openPage({ path: '/cadastro', scriptsAfter });
    for (const label of LABELS) await find(page, label).fill(VALUES[label]);

    // Without `force`, Playwright would wait for the button to be ready.
    await page.getByRole('button', { name: 'Criar loja' }).click({ force: true });
    await find(page, 'Senha').press('Enter');
    load();
    await waitForForm(page);

    expect(await readValues(page)).toEqual(Object.values(VALUES));
    await expect
      .poll(() => readDescription(find(page, 'Endereço da loja online')))
      .toBe('É o final do link da vitrine: /loja/casa-jacinta');
    expect(api.received(SIGN_UP)).toEqual([]);
  });

  it('never puts the password in the address, even without JavaScript', async () => {
    const page = await browser.openPage({ path: '/cadastro', javaScriptEnabled: false });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));

    for (const label of LABELS) await find(page, label).fill(VALUES[label]);
    // The button waits for the JavaScript, so the browser is told to send the form.
    await page.locator('form').evaluate((form: HTMLFormElement) => form.submit());

    await expect.poll(() => find(page, 'Senha').inputValue()).toBe('');
    expect(requests).toContain(`POST ${browser.url}/cadastro`);
    expect(requests.filter((request) => request.includes('letras'))).toEqual([]);
    expect(page.url()).toBe(`${browser.url}/cadastro`);
  });

  it('AUTH-64 asks only for the store when the person already has an account', async () => {
    api.person = WITHOUT_STORE;
    const page = await openForm(SIGNED_IN);
    expect(await page.locator('label').allInnerTexts()).toEqual([
      'Nome da loja',
      'Endereço da loja online',
    ]);
    expect(await page.getByRole('link', { name: 'Já tenho conta' }).count()).toBe(0);

    await fillAndSend(page, ['Nome da loja', 'Endereço da loja online']);

    await page.waitForURL('**/painel/agenda');
    expect(api.received(CREATE_STORE).map(({ body }) => JSON.parse(body) as unknown)).toEqual([
      { storeName: 'Casa Jacinta', slug: 'casa-jacinta' },
    ]);
    expect(api.received(SIGN_UP)).toEqual([]);
  });

  it('AUTH-33 leads to /entrar when the session ends before the store is sent', async () => {
    api.person = WITHOUT_STORE;
    const page = await openForm(SIGNED_IN);
    api.person = null;
    api.answer(CREATE_STORE, { status: 401, body: { code: 'UNAUTHENTICATED' } });

    await fillAndSend(page, ['Nome da loja', 'Endereço da loja online']);

    await page.waitForURL('**/entrar?sessao=encerrada');
  });

  it('leads who already has a store to the orders', async () => {
    const page = await browser.openPage({ ...SIGNED_IN, path: '/cadastro' });

    expect(readPath(page)).toBe('/painel/pedidos');
  });
});
