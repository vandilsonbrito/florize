import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, WITHOUT_STORE } from './fake-api';
import { isFocused, readDescription, waitForForm } from './forms';

const EMAIL = 'marina@exemplo.com';
const PASSWORD = ' senha com espaços ';
const SIGN_IN = 'POST /api/v1/session';
const SESSION_ENDED = 'Sua sessão terminou';

describe('/entrar', () => {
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
    const page = await browser.openPage({ path: '/entrar', ...options });
    await waitForForm(page);
    return page;
  }

  const findEmail = (page: Page) => page.getByLabel('E-mail');
  const findPassword = (page: Page) => page.getByLabel('Senha', { exact: true });
  const readPath = (page: Page) => new URL(page.url()).pathname;

  async function signIn(page: Page): Promise<void> {
    await findEmail(page).fill(EMAIL);
    await findPassword(page).fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
  }

  it('AUTH-14 shows the form with the fields empty, and says nothing about a session', async () => {
    const page = await openForm();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Entrar no painel');
    expect(await findEmail(page).inputValue()).toBe('');
    expect(await findPassword(page).inputValue()).toBe('');
    expect(await findEmail(page).getAttribute('autocomplete')).toBe('username');
    expect(await findPassword(page).getAttribute('autocomplete')).toBe('current-password');
    expect(await findPassword(page).getAttribute('type')).toBe('password');
    expect(await page.getByRole('img', { name: 'Florize' }).isVisible()).toBe(true);
    // The photo says nothing, so it has no name to find it by.
    const photo = page.locator('main img[alt=""]');
    expect(await photo.isVisible()).toBe(true);
    expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(
      0,
    );
    expect(await page.getByText(SESSION_ENDED).count()).toBe(0);
  });

  it('AUTH-15 opens the orders after the right e-mail and password', async () => {
    const page = await openForm();

    await signIn(page);

    await page.waitForURL('**/painel/pedidos');
    expect(await page.getByRole('heading', { name: 'Pedidos' }).isVisible()).toBe(true);
    const [request] = api.received(SIGN_IN);
    expect(JSON.parse(request?.body ?? '')).toEqual({ email: EMAIL, password: PASSWORD });
  });

  it('AUTH-15 also signs in with Enter', async () => {
    const page = await openForm();
    await findEmail(page).fill(EMAIL);
    await findPassword(page).fill(PASSWORD);

    await page.keyboard.press('Enter');

    await page.waitForURL('**/painel/pedidos');
  });

  it('AUTH-16 says that one of the two is wrong, keeps the e-mail and goes to the password', async () => {
    api.answer(SIGN_IN, { status: 401, body: { code: 'INVALID_CREDENTIALS', message: 'No' } });
    const page = await openForm();

    await signIn(page);

    await expect
      .poll(() => page.getByRole('main').getByRole('alert').allInnerTexts())
      .toEqual(['E-mail ou senha incorretos.']);
    expect(await findEmail(page).inputValue()).toBe(EMAIL);
    await expect.poll(() => isFocused(findPassword(page))).toBe(true);
    expect(await page.context().cookies()).toEqual([]);
  });

  it('AUTH-19 says how many minutes are left, and keeps the e-mail', async () => {
    api.answer(SIGN_IN, {
      status: 429,
      headers: { 'Retry-After': '61' },
      body: { code: 'TOO_MANY_ATTEMPTS', message: 'Wait' },
    });
    const page = await openForm();

    await signIn(page);

    await page.getByText('Muitas tentativas. Tente de novo em 2 minutos.').waitFor();
    expect(await findEmail(page).inputValue()).toBe(EMAIL);
  });

  it.each([
    ['AUTH-22', 'is off', () => (api.isOff = true)],
    [
      'AUTH-56',
      'has no database',
      () =>
        api.answer(SIGN_IN, {
          status: 503,
          body: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
        }),
    ],
  ])('%s asks to try again and keeps the e-mail when the api %s', async (_, __, fail) => {
    fail();
    const page = await openForm();

    await signIn(page);

    await page.getByText('Não foi possível entrar agora. Tente de novo.').waitFor();
    expect(await findEmail(page).inputValue()).toBe(EMAIL);

    api.reset();
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/painel/pedidos');
  });

  it('shows what is wrong below each field, and goes to the first one', async () => {
    api.answer(SIGN_IN, {
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        message: 'Invalid fields',
        fields: [
          { path: 'email', code: 'INVALID_EMAIL' },
          { path: 'password', code: 'REQUIRED' },
        ],
      },
    });
    const page = await openForm();
    await findEmail(page).fill('marina');

    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect.poll(() => isFocused(findEmail(page))).toBe(true);
    expect(await readDescription(findEmail(page))).toBe(
      'Confira o e-mail. Exemplo: nome@exemplo.com.',
    );
    expect(await readDescription(findPassword(page))).toBe('Preencha este campo.');
    expect(await findEmail(page).inputValue()).toBe('marina');
    expect(await page.getByRole('main').getByRole('alert').count()).toBe(0);
  });

  it('shows "Entrando" and sends the form once, even with a second click', async () => {
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(SIGN_IN, { status: 401, body: { code: 'INVALID_CREDENTIALS' }, after });
    const page = await openForm();
    await signIn(page);
    const button = page.locator('button[type="submit"]');
    await expect.poll(() => button.getAttribute('aria-busy')).toBe('true');
    expect(await button.innerText()).toBe('Entrando');

    // Without `force`, Playwright would wait for the button to be ready.
    await button.click({ force: true });
    await findPassword(page).press('Enter');
    answer();

    await page.getByText('E-mail ou senha incorretos.').waitFor();
    expect(api.received(SIGN_IN)).toHaveLength(1);
  });

  it('keeps what was typed when the person tries to send before the page is ready', async () => {
    let load = () => {};
    const scriptsAfter = new Promise<void>((resolve) => (load = resolve));
    const page = await browser.openPage({ path: '/entrar', scriptsAfter });
    await findEmail(page).fill(EMAIL);
    await findPassword(page).fill(PASSWORD);

    // Without `force`, Playwright would wait for the button to be ready.
    await page.getByRole('button', { name: 'Entrar' }).click({ force: true });
    await findPassword(page).press('Enter');
    load();
    await waitForForm(page);

    expect(await findEmail(page).inputValue()).toBe(EMAIL);
    expect(await findPassword(page).inputValue()).toBe(PASSWORD);
    expect(api.received(SIGN_IN)).toEqual([]);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/painel/pedidos');
  });

  it('never puts the password in the address, even without JavaScript', async () => {
    const page = await browser.openPage({ path: '/entrar', javaScriptEnabled: false });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));

    await findEmail(page).fill(EMAIL);
    await findPassword(page).fill(PASSWORD);
    // The button waits for the JavaScript, so the browser is told to send the form.
    await page.locator('form').evaluate((form: HTMLFormElement) => form.submit());

    await expect.poll(() => findPassword(page).inputValue()).toBe('');
    expect(requests).toContain(`POST ${browser.url}/entrar`);
    expect(requests.filter((request) => request.includes('senha'))).toEqual([]);
    expect(page.url()).toBe(`${browser.url}/entrar`);
  });

  it.each([
    ['AUTH-21', 'Cadastrar minha loja', '/cadastro'],
    ['AUTH-23', 'Esqueci a senha', '/recuperar-senha'],
  ])('%s opens the page of "%s"', async (_, name, path) => {
    const page = await openForm();

    await page.getByRole('link', { name }).click();

    await expect.poll(() => readPath(page)).toBe(path);
  });

  it('AUTH-33 says that the session ended', async () => {
    const page = await openForm({ path: '/entrar?sessao=encerrada' });

    expect(await page.getByRole('status').innerText()).toContain(SESSION_ENDED);
  });

  it('AUTH-33 says that the session ended when its cookie is still there', async () => {
    api.person = null;

    const page = await openForm({ ...SIGNED_IN, path: '/painel/pedidos' });

    expect(readPath(page)).toBe('/entrar');
    expect(await page.getByRole('status').innerText()).toContain(SESSION_ENDED);
  });

  it('AUTH-67 leads who is signed in to the orders', async () => {
    const page = await browser.openPage({ ...SIGNED_IN, path: '/entrar' });

    expect(readPath(page)).toBe('/painel/pedidos');
  });

  it('leads who is signed in without a store to /sem-loja', async () => {
    api.person = WITHOUT_STORE;

    const page = await browser.openPage({ ...SIGNED_IN, path: '/entrar' });

    expect(readPath(page)).toBe('/sem-loja');
  });
});
