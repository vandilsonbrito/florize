import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { ANDRE_LINK, FakeApi, INVITATION_TOKEN, PASSWORD } from './fake-api';
import { isFocused, readDescription } from './forms';
import { readReferers } from './referers';

const PATH = `/convite/${INVITATION_TOKEN}`;
const POST_ACCOUNT = `POST /api/v1/invitation-links/${INVITATION_TOKEN}/account`;
const POST_ACCEPTANCE = `POST /api/v1/invitation-links/${INVITATION_TOKEN}/acceptance`;
const OTHER_STORE_TEXT = 'Este e-mail já participa de outra loja. Cada conta participa de uma só.';
const ROLE_TEXT =
  'Você entra como funcionária ou funcionário: vê os pedidos e a agenda, avança o preparo e marca produtos como indisponíveis.';

describe('the invitation link', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    // Who opens an invitation has no session yet.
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
  const findAccept = (page: Page) => page.getByRole('button', { name: 'Aceitar convite' });
  const readTitle = (page: Page) => page.getByRole('heading', { level: 1 }).innerText();
  const readReferrerRule = async (path = PATH) =>
    (await fetch(`${browser.url}${path}`)).headers.get('referrer-policy');

  async function accept(name = 'André Luz', password = 'uma-senha-longa'): Promise<Page> {
    const page = await open();
    await findField(page, 'Seu nome').fill(name);
    await findField(page, 'Crie uma senha').fill(password);
    await findAccept(page).click();
    return page;
  }

  it('TEAM-29 says who invited, to which store and as what', async () => {
    const page = await open();

    expect(await readTitle(page)).toBe('Marina convidou você para a Casa Jacinta');
    expect(await page.getByRole('main').innerText()).toContain(ROLE_TEXT);
    const email = findField(page, 'E-mail');
    expect(await email.inputValue()).toBe('andre@exemplo.com');
    expect(await email.getAttribute('readonly')).not.toBeNull();
    expect(await findField(page, 'Seu nome').getAttribute('autocomplete')).toBe('name');
    const password = findField(page, 'Crie uma senha');
    expect(await password.getAttribute('autocomplete')).toBe('new-password');
    expect(await readDescription(password)).toContain('Pelo menos 10 caracteres.');
  });

  it('TEAM-68 only opening the page sends nothing', async () => {
    await open();

    expect(api.requests.filter(({ route }) => route.startsWith('POST'))).toEqual([]);
  });

  it('TEAM-31 takes the person to the orders of the store', async () => {
    const page = await accept();

    await page.waitForURL('**/painel/pedidos');
    await page.getByRole('heading', { name: 'Pedidos' }).waitFor();
    expect(api.received(POST_ACCOUNT).map(({ body }) => JSON.parse(body))).toEqual([
      { name: 'André Luz', password: 'uma-senha-longa' },
    ]);
  });

  it('TEAM-31 does not show the form again with the back button', async () => {
    const page = await open('/entrar');
    await page.goto(`${browser.url}${PATH}`);
    await page.waitForLoadState('networkidle');
    await findField(page, 'Seu nome').fill('André Luz');
    await findField(page, 'Crie uma senha').fill('uma-senha-longa');
    await findAccept(page).click();
    await page.waitForURL('**/painel/pedidos');

    await page.goBack();
    await page.waitForLoadState('networkidle');

    expect(new URL(page.url()).pathname).not.toBe(PATH);
    expect(await findAccept(page).count()).toBe(0);
  });

  it.each([
    ['unknown', '/convite/nao-existe'],
    ['malformed', '/convite/um.dois'],
  ])('TEAM-32 answers 404 with the same page for a link that is %s', async (_, path) => {
    const response = await fetch(`${browser.url}${path}`);
    expect(response.status).toBe(404);

    const page = await open(path);
    expect(await readTitle(page)).toBe('Este convite não vale mais');
    expect(await page.getByRole('main').innerText()).toContain('Peça um novo convite à loja.');
    expect(await readReferrerRule(path)).toBe('no-referrer');
  });

  it.each([
    ['TEAM-33', '', 'uma-senha-longa', 'Seu nome', 'Preencha este campo.'],
    ['TEAM-33', 'André Luz', 'curta', 'Crie uma senha', 'Use pelo menos 10 caracteres.'],
  ])('%s says on the field what is wrong: "%s", "%s"', async (_, name, password, label, text) => {
    const page = await accept(name, password);

    await page.getByText(text, { exact: false }).last().waitFor();
    expect(await readDescription(findField(page, label))).toContain(text);
    expect(await isFocused(findField(page, label))).toBe(true);
    expect(await findField(page, 'Seu nome').inputValue()).toBe(name);
    expect(await findField(page, 'Crie uma senha').inputValue()).toBe(password);
  });

  it('TEAM-33 keeps what was typed when the api fails', async () => {
    api.answer(POST_ACCOUNT, { status: 500, body: { code: 'INTERNAL_ERROR' } });

    const page = await accept();

    await page.getByText('Não foi possível aceitar o convite agora. Tente de novo.').waitFor();
    expect(await findField(page, 'Crie uma senha').inputValue()).toBe('uma-senha-longa');
  });

  it('TEAM-35 shows that the invitation is over when it ends before the form is sent', async () => {
    const page = await open();
    api.invitationLinks.clear();

    await findField(page, 'Seu nome').fill('André Luz');
    await findField(page, 'Crie uma senha').fill('uma-senha-longa');
    await findAccept(page).click();

    await page.getByRole('heading', { name: 'Este convite não vale mais' }).waitFor();
  });

  it('TEAM-70 keeps the link out of the title and out of the referrer', async () => {
    const page = await accept();
    await page.waitForURL('**/painel/pedidos');

    expect(await page.title()).not.toContain(INVITATION_TOKEN);
    expect(api.received(POST_ACCOUNT)[0]!.headers.referer).toBeUndefined();
    // The api limits the attempts by the address of who sends them.
    expect(api.received(POST_ACCOUNT)[0]!.headers['x-forwarded-for']).toBeDefined();
  });

  const setStatus = (status: 'existing_account' | 'other_store') =>
    api.invitationLinks.set(INVITATION_TOKEN, { ...ANDRE_LINK, status });

  async function acceptWithAccount(password: string): Promise<Page> {
    setStatus('existing_account');
    const page = await open();
    await findField(page, 'Sua senha').fill(password);
    await findAccept(page).click();
    return page;
  }

  it('TEAM-37 asks only for the password that the person already has', async () => {
    setStatus('existing_account');

    const page = await open();

    expect(await readTitle(page)).toBe('Marina convidou você para a Casa Jacinta');
    expect(await findField(page, 'E-mail').inputValue()).toBe('andre@exemplo.com');
    expect(await findField(page, 'E-mail').getAttribute('readonly')).not.toBeNull();
    expect(await page.getByRole('main').locator('input').count()).toBe(2);
    expect(await findField(page, 'Sua senha').getAttribute('autocomplete')).toBe(
      'current-password',
    );
  });

  it('TEAM-38 takes the person to the orders of the store, without a way back', async () => {
    const page = await acceptWithAccount(PASSWORD);

    await page.waitForURL('**/painel/pedidos');
    expect(api.received(POST_ACCEPTANCE).map(({ body }) => JSON.parse(body))).toEqual([
      { password: PASSWORD },
    ]);
    await page.goBack();
    expect(await findAccept(page).count()).toBe(0);
  });

  it('TEAM-39 says that the password is wrong and keeps the page', async () => {
    const page = await acceptWithAccount('senha-errada');

    await page.getByRole('alert').filter({ hasText: 'Senha incorreta.' }).waitFor();
    expect(await findField(page, 'Sua senha').inputValue()).toBe('senha-errada');
    expect(await isFocused(findField(page, 'Sua senha'))).toBe(true);
    expect(new URL(page.url()).pathname).toBe(PATH);
  });

  it('TEAM-39 says how long to wait after too many attempts', async () => {
    api.answer(POST_ACCEPTANCE, {
      status: 429,
      headers: { 'Retry-After': '120' },
      body: { code: 'TOO_MANY_ATTEMPTS' },
    });

    const page = await acceptWithAccount(PASSWORD);

    await page.getByText('Muitas tentativas. Tente de novo em 2 minutos.').waitFor();
  });

  it('TEAM-40 explains who is in another store, without a way to accept', async () => {
    setStatus('other_store');

    const page = await open();

    expect(await page.getByRole('main').innerText()).toContain(OTHER_STORE_TEXT);
    expect(await page.getByRole('main').innerText()).toContain('andre@exemplo.com');
    expect(await page.locator('form, input, button').count()).toBe(0);
  });

  it('TEAM-40 changes the form for the explanation when the api refuses', async () => {
    setStatus('existing_account');
    const page = await open();
    setStatus('other_store');

    await findField(page, 'Sua senha').fill(PASSWORD);
    await findAccept(page).click();

    await page.getByText(OTHER_STORE_TEXT).waitFor();
    expect(await findAccept(page).count()).toBe(0);
  });

  it('TEAM-37 asks for the current password when the account appears in the meantime', async () => {
    const page = await open();
    setStatus('existing_account');
    api.answer(POST_ACCOUNT, {
      status: 409,
      body: { code: 'EMAIL_TAKEN', fields: [{ path: 'email', code: 'EMAIL_TAKEN' }] },
    });

    await findField(page, 'Seu nome').fill('André Luz');
    await findField(page, 'Crie uma senha').fill('uma-senha-longa');
    await findAccept(page).click();

    await findField(page, 'Sua senha').waitFor();
  });

  it('TEAM-91 opens the password recovery from the invitation', async () => {
    const link = (page: Page) => page.getByRole('link', { name: 'Esqueci a senha' });
    expect(await link(await open()).count()).toBe(0);
    setStatus('existing_account');
    const page = await open();

    await link(page).click();

    await page.getByRole('heading', { name: 'Recuperar a senha' }).waitFor();
    const { pathname, search } = new URL(page.url());
    expect([pathname, search]).toEqual(['/recuperar-senha', '']);
    // The invitation stays as it was.
    expect(api.requests.filter(({ route }) => !route.startsWith('GET'))).toEqual([]);
  });

  it.each([
    ['works', PATH],
    ['does not work', '/convite/nao-existe'],
  ])('TEAM-70 keeps a link that %s out of the referrer of its files', async (_, path) => {
    const requests = await readReferers(await open(path));

    const types = requests.map(({ type }) => type);
    expect(types).toEqual(expect.arrayContaining(['document', 'stylesheet', 'script', 'image']));
    expect(requests.filter(({ referer }) => referer.includes(path))).toEqual([]);
  });

  it('TEAM-32 does not ask the api about a malformed link', async () => {
    await open('/convite/um.dois');

    expect(api.requests.filter(({ route }) => route.includes('um.dois'))).toEqual([]);
  });

  it.each([
    ['new_account', 'Crie uma senha', POST_ACCOUNT],
    ['existing_account', 'Sua senha', POST_ACCEPTANCE],
  ] as const)(
    'TEAM-31 sends one acceptance for a double submit: %s',
    async (status, label, sent) => {
      api.invitationLinks.set(INVITATION_TOKEN, { ...ANDRE_LINK, status });
      const page = await open();
      if (status === 'new_account') await findField(page, 'Seu nome').fill('André Luz');
      await findField(page, label).fill(PASSWORD);
      let answer = () => {};
      api.hold = new Promise<void>((resolve) => (answer = resolve));

      await findAccept(page).dblclick();
      await findField(page, label).press('Enter');
      answer();

      await page.waitForURL('**/painel/pedidos');
      expect(api.received(sent)).toHaveLength(1);
    },
  );
});
