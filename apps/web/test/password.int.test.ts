import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, RESET_TOKEN, SIGNED_IN, OWNER } from './fake-api';
import { isFocused, readDescription } from './forms';
import { readReferers } from './referers';

const PATH = '/recuperar-senha';
const POST_RESET = 'POST /api/v1/password-resets';
const LINK = `/recuperar-senha/${RESET_TOKEN}`;
const POST_PASSWORD = `POST /api/v1/password-reset-links/${RESET_TOKEN}`;
const CHANGED = 'Senha trocada. Entre com a senha nova.';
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

  async function save(password: string): Promise<Page> {
    const page = await open(LINK);
    await findField(page, 'Senha nova').fill(password);
    await findButton(page, 'Salvar senha').click();
    return page;
  }

  it('TEAM-64 asks for the new password, without using the link', async () => {
    const page = await open(LINK);

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Criar uma senha nova');
    const field = findField(page, 'Senha nova');
    expect(await field.getAttribute('autocomplete')).toBe('new-password');
    expect(await readDescription(field)).toContain('Pelo menos 10 caracteres.');
    const answer = await fetch(`${browser.url}${LINK}`);
    expect(answer.headers.get('referrer-policy')).toBe('no-referrer');
    expect(api.requests.filter(({ route }) => route.startsWith('POST'))).toEqual([]);
  });

  it.each([
    ['unknown', '/recuperar-senha/nao-existe'],
    ['malformed', '/recuperar-senha/um.dois'],
  ])('TEAM-61 answers 404 with the same page for a link that is %s', async (_, path) => {
    expect((await fetch(`${browser.url}${path}`)).status).toBe(404);

    const page = await open(path);
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe(
      'Este link não vale mais',
    );
    await page.getByRole('link', { name: 'Pedir outro link' }).click();
    await page.getByRole('heading', { name: 'Recuperar a senha' }).waitFor();
  });

  it('TEAM-61 shows that the link is over when it ends before the form is sent', async () => {
    const page = await open(LINK);
    api.resetTokens.clear();

    await findField(page, 'Senha nova').fill('uma-senha-longa');
    await findButton(page, 'Salvar senha').click();

    await page.getByRole('heading', { name: 'Este link não vale mais' }).waitFor();
  });

  it('TEAM-62 says on the field that the password is short, and keeps it', async () => {
    const page = await save('curta');

    await page.getByText('Use pelo menos 10 caracteres.').last().waitFor();
    expect(await readDescription(findField(page, 'Senha nova'))).toContain(
      'Use pelo menos 10 caracteres.',
    );
    expect(await isFocused(findField(page, 'Senha nova'))).toBe(true);
    expect(await findField(page, 'Senha nova').inputValue()).toBe('curta');
  });

  it('TEAM-64 goes to the sign in with the confirmation, and not as an ended session', async () => {
    api.person = OWNER;
    const page = await browser.openPage({ ...SIGNED_IN, path: LINK });
    pages.push(page);
    await page.waitForLoadState('networkidle');

    await findField(page, 'Senha nova').fill('uma-senha-longa');
    await findButton(page, 'Salvar senha').click();

    await page.getByText(CHANGED).waitFor();
    expect(new URL(page.url()).pathname).toBe('/entrar');
    expect(await readMain(page)).not.toContain('Sua sessão terminou');
    expect(api.received(POST_PASSWORD).map(({ body }) => JSON.parse(body))).toEqual([
      { password: 'uma-senha-longa' },
    ]);
  });

  it('TEAM-64 does not bring the form back with the back button', async () => {
    const page = await open('/entrar');
    await page.goto(`${browser.url}${LINK}`);
    await page.waitForLoadState('networkidle');
    await findField(page, 'Senha nova').fill('uma-senha-longa');
    await findButton(page, 'Salvar senha').click();
    await page.getByText(CHANGED).waitFor();

    await page.goBack();
    await page.waitForLoadState('networkidle');

    expect(new URL(page.url()).pathname).not.toBe(LINK);
    expect(await findButton(page, 'Salvar senha').count()).toBe(0);
  });

  it.each([
    ['works', LINK],
    ['does not work', '/recuperar-senha/nao-existe'],
  ])('TEAM-70 keeps a link that %s out of the referrer of its files', async (_, path) => {
    const requests = await readReferers(await open(path));

    const types = requests.map(({ type }) => type);
    expect(types).toEqual(expect.arrayContaining(['document', 'stylesheet', 'script', 'image']));
    expect(requests.filter(({ referer }) => referer.includes(path))).toEqual([]);
  });

  it('TEAM-61 does not ask the api about a malformed link', async () => {
    await open('/recuperar-senha/um.dois');

    expect(api.requests.filter(({ route }) => route.includes('um.dois'))).toEqual([]);
  });

  it('TEAM-64 sends one new password for a double submit', async () => {
    const page = await open(LINK);
    await findField(page, 'Senha nova').fill('uma-senha-longa');
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await findButton(page, 'Salvar senha').dblclick();
    await findField(page, 'Senha nova').press('Enter');
    answer();

    await page.getByText(CHANGED).waitFor();
    expect(api.received(POST_PASSWORD)).toHaveLength(1);
  });
});
