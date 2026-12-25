import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { isFocused, readDescription } from './forms';

const PATH = '/recuperar-senha';
const POST_RESET = 'POST /api/v1/password-resets';
const SENT_TEXT = 'Se houver uma conta com esse endereço, o link chega em alguns minutos.';

describe('the password recovery', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.person = null;
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path = PATH): Promise<Page> {
    const page = await browser.openPage({ path });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const readMain = (page: Page) => page.getByRole('main').innerText();

  async function ask(email: string): Promise<Page> {
    const page = await open();
    await findField(page, 'E-mail').fill(email);
    await findButton(page, 'Enviar link').click();
    return page;
  }

  it('TEAM-56 opens with the form and without the notice', async () => {
    const page = await open();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Recuperar a senha');
    expect(await readMain(page)).toContain(
      'Informe seu e-mail. Enviamos um link para criar uma senha nova.',
    );
    expect(await findField(page, 'E-mail').getAttribute('autocomplete')).toBe('username');
    expect(await readMain(page)).not.toContain('Confira seu e-mail');
    expect(api.received(POST_RESET)).toEqual([]);
  });

  it('TEAM-57 shows the notice without saying whether the account exists', async () => {
    const page = await ask('marina@exemplo.com');

    await page.getByText('Confira seu e-mail').waitFor();
    expect(await readMain(page)).toContain(SENT_TEXT);
    expect(await findField(page, 'E-mail').inputValue()).toBe('marina@exemplo.com');
    expect(api.received(POST_RESET).map(({ body }) => JSON.parse(body))).toEqual([
      { email: 'marina@exemplo.com' },
    ]);
  });

  it('TEAM-63 says how long to wait, without the notice', async () => {
    const page = await ask('marina@exemplo.com');
    await page.getByText('Confira seu e-mail').waitFor();
    api.answer(POST_RESET, {
      status: 429,
      headers: { 'Retry-After': '1500' },
      body: { code: 'TOO_MANY_ATTEMPTS' },
    });

    await findButton(page, 'Enviar link').click();

    await page.getByText('Muitas tentativas. Tente de novo em 25 minutos.').waitFor();
    expect(await readMain(page)).not.toContain('Confira seu e-mail');
  });

  it.each([
    ['', 'Preencha este campo.'],
    ['marina', 'Confira o e-mail. Exemplo: nome@exemplo.com.'],
  ])('TEAM-66 says on the field what is wrong with "%s"', async (email, text) => {
    const page = await ask(email);

    await page.getByText(text).waitFor();
    expect(await readDescription(findField(page, 'E-mail'))).toContain(text);
    expect(await isFocused(findField(page, 'E-mail'))).toBe(true);
    expect(await findField(page, 'E-mail').inputValue()).toBe(email);
    expect(await readMain(page)).not.toContain('Confira seu e-mail');
  });

  it('TEAM-67 goes back to the sign in', async () => {
    const page = await open();

    await page.getByRole('link', { name: 'Voltar para o login' }).click();

    await page.getByRole('heading', { name: 'Entrar no painel' }).waitFor();
    expect(new URL(page.url()).pathname).toBe('/entrar');
  });
});
