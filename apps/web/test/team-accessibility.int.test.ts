import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, press, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import {
  ANDRE_LINK,
  FakeApi,
  INVITATION_TOKEN,
  MARINA,
  OWNER,
  PASSWORD,
  RESET_TOKEN,
  SIGNED_IN,
  STAFF,
  staffMember,
} from './fake-api';

const TITLE = 'TEAM-73 works from 320 to 960 px, with the keyboard and without axe violations';
const WIDTHS = [320, 640, 960];
// The longest that the api accepts, each in one word, which is the hardest to fit.
const NAME = 'a'.repeat(80);
const email = (letter: string) => `${letter.repeat(242)}@exemplo.com`;

const PEOPLE = '/api/v1/team/members?page=1&pageSize=100';
const INVITE = 'POST /api/v1/team/invitations';
const CANCEL = 'DELETE /api/v1/team/invitations/convite';
const REMOVE = 'DELETE /api/v1/team/members/julio';
const INVITATION = `/convite/${INVITATION_TOKEN}`;
const RESET = `/recuperar-senha/${RESET_TOKEN}`;
const FAILURE = { status: 500, body: { code: 'INTERNAL_ERROR' } };

describe('the team and password pages, from 320 to 960 px', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.person = { user: { name: NAME }, store: { ...OWNER.store!, name: NAME, ownerName: NAME } };
    api.members = [
      { ...MARINA, name: NAME, email: email('m') },
      { ...staffMember('julio', NAME), email: email('j') },
    ];
    api.invitations = [{ id: 'convite', email: email('c') }];
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(width: number, path: string, options = SIGNED_IN): Promise<Page> {
    const page = await browser.openPage({ ...options, path, width });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const openTeam = (width: number) => open(width, '/painel/equipe');

  /** A page for who has no session, with an invitation of long names. */
  function openPublic(width: number, path: string): Promise<Page> {
    api.person = null;
    return open(width, path, {} as typeof SIGNED_IN);
  }

  const setLink = (status: typeof ANDRE_LINK.status) =>
    api.invitationLinks.set(INVITATION_TOKEN, {
      status,
      inviterName: NAME,
      storeName: NAME,
      email: email('a'),
    });

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findDialog = (page: Page) => page.getByRole('alertdialog');
  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });

  async function type(page: Page, label: string, value: string): Promise<void> {
    await tabTo(page, findField(page, label));
    await page.keyboard.type(value);
  }

  it.each(WIDTHS)(`${TITLE}: the list and the invitation form at %i px`, async (width) => {
    const page = await openTeam(width);
    await expectUsable(page, 'list');

    await findButton(page, 'Convidar pessoa').click();
    await expectUsable(page, 'form');

    await findButton(page, 'Enviar convite').click();
    await page.getByText('Preencha este campo.').waitFor();
    await expectUsable(page, 'error in the field');

    api.answer(INVITE, FAILURE);
    await findField(page, 'E-mail').fill(email('n'));
    await findButton(page, 'Enviar convite').click();
    await page.getByText('Não foi possível enviar o convite agora.', { exact: false }).waitFor();
    await expectUsable(page, 'general error');

    await findButton(page, 'Reenviar convite').click();
    await page.getByText('Convite reenviado.').waitFor();
    await expectUsable(page, 'sent again');
  });

  it.each(WIDTHS)(`${TITLE}: the dialogs at %i px`, async (width) => {
    const page = await openTeam(width);
    api.answer(CANCEL, FAILURE);
    api.answer(REMOVE, FAILURE);

    await findButton(page, 'Cancelar convite').click();
    await expectUsable(page, 'cancel dialog');
    await findButton(page, 'Cancelar o convite').click();
    await findDialog(page).getByRole('alert').waitFor();
    await expectUsable(page, 'cancel dialog with an error');
    await findButton(page, 'Manter convite').click();

    await findButton(page, 'Remover').click();
    await expectUsable(page, 'remove dialog');
    await findButton(page, 'Remover acesso').click();
    await findDialog(page).getByRole('alert').waitFor();
    await expectUsable(page, 'remove dialog with an error');
    await findButton(page, 'Não remover agora').click();

    api.invitations = [];
    await findButton(page, 'Reenviar convite').click();
    await page.getByText('Este convite mudou.', { exact: false }).waitFor();
    await expectUsable(page, 'invitation that changed');
  });

  it.each(WIDTHS)(`${TITLE}: while sending at %i px`, async (width) => {
    const page = await openTeam(width);
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await findButton(page, 'Convidar pessoa').click();
    await findField(page, 'E-mail').fill(email('n'));
    await findButton(page, 'Enviar convite').click();
    await expectUsable(page, 'inviting');
    await findButton(page, 'Remover').click();
    await findButton(page, 'Remover acesso').click();
    await expectUsable(page, 'removing');
    answer();
  });

  it.each(WIDTHS)(`${TITLE}: loading, failed and staff at %i px`, async (width) => {
    const page = await open(width, '/painel/pedidos');
    let answer = () => {};
    api.answer(`GET ${PEOPLE}`, { ...FAILURE, after: new Promise<void>((r) => (answer = r)) });

    await page.getByRole('link', { name: 'Equipe' }).click();
    await page.getByText('Carregando a equipe').waitFor();
    await expectUsable(page, 'loading');
    answer();
    await findButton(page, 'Tentar de novo').waitFor();
    await expectUsable(page, 'failed to load');

    api.person = { ...STAFF, store: { ...STAFF.store!, name: NAME, ownerName: NAME } };
    const staff = await openTeam(width);
    await expectUsable(staff, 'staff');
  });

  it.each(WIDTHS)(
    'TEAM-69 scrolls the table with the keyboard, and not the page, at %i px',
    async (width) => {
      const page = await openTeam(width);
      const region = page.getByRole('region', { name: 'Pessoas e convites' });
      const readScroll = () =>
        region.evaluate((element) => [
          element.scrollLeft,
          element.scrollWidth - element.clientWidth,
        ]);
      // With these names and e-mails, the table never fits.
      expect((await readScroll())[1]).toBeGreaterThan(0);

      await tabTo(page, region);
      await page.keyboard.press('ArrowRight');

      await expect.poll(async () => (await readScroll())[0]).toBeGreaterThan(0);
      await expectUsable(page, 'table scrolled');
    },
  );

  it.each(WIDTHS)(
    `${TITLE}: inviting and sending again with the keyboard at %i px`,
    async (width) => {
      const page = await openTeam(width);

      await press(page, findButton(page, 'Convidar pessoa'));
      await page.keyboard.type('bia@exemplo.com');
      await page.keyboard.press('Enter');
      await page.getByText('2 convites abertos', { exact: false }).waitFor();
      await expectFocusOn(page, findButton(page, 'Convidar pessoa'));

      // By the row: sent again, the invitation goes to the end of the list.
      const row = page.getByRole('row').filter({ hasText: email('c') });
      const resend = row.getByRole('button', { name: 'Reenviar convite' });
      await press(page, resend);
      await page.getByText('Convite reenviado.').waitFor();
      await expectFocusOn(page, resend);
    },
  );

  it.each([
    ['cancelling', 'Cancelar convite', 'Manter convite', 'Cancelar o convite', 'email'],
    ['removing', 'Remover', 'Não remover agora', 'Remover acesso', 'person'],
  ])(`${TITLE}: %s with the keyboard`, async (_, opener, keep, confirm) => {
    for (const width of WIDTHS) {
      api.reset();
      const page = await openTeam(width);

      await press(page, findButton(page, opener).first());
      await findDialog(page).waitFor();
      await expectFocusOn(page, findButton(page, keep));
      await page.keyboard.press('Escape');
      await expectFocusOn(page, findButton(page, opener).first());

      await page.keyboard.press('Enter');
      await findDialog(page).waitFor();
      await press(page, findButton(page, confirm));

      await findDialog(page).waitFor({ state: 'detached' });
      await expectFocusOn(page, findTitle(page));
    }
  });

  it.each(WIDTHS)(`${TITLE}: the invitation pages at %i px`, async (width) => {
    setLink('new_account');
    const page = await openPublic(width, INVITATION);
    await expectUsable(page, 'new account');
    await findButton(page, 'Aceitar convite').click();
    await page.getByText('Preencha este campo.').first().waitFor();
    await expectUsable(page, 'errors in the fields');

    setLink('existing_account');
    const existing = await openPublic(width, INVITATION);
    await findField(existing, 'Sua senha').fill('senha-errada');
    await findButton(existing, 'Aceitar convite').click();
    await existing.getByText('Senha incorreta.').waitFor();
    await expectUsable(existing, 'wrong password');

    setLink('other_store');
    await expectUsable(await openPublic(width, INVITATION), 'other store');
    await expectUsable(await openPublic(width, '/convite/nao-existe'), 'invitation that is over');
  });

  it.each(WIDTHS)(`${TITLE}: the password pages at %i px`, async (width) => {
    const page = await openPublic(width, '/recuperar-senha');
    await expectUsable(page, 'ask for a link');
    await findButton(page, 'Enviar link').click();
    await page.getByText('Preencha este campo.').waitFor();
    await expectUsable(page, 'error in the e-mail');
    await findField(page, 'E-mail').fill(email('r'));
    await findButton(page, 'Enviar link').click();
    await page.getByText('Confira seu e-mail').waitFor();
    await expectUsable(page, 'link sent');
    api.answer('POST /api/v1/password-resets', {
      status: 429,
      headers: { 'Retry-After': '1500' },
      body: { code: 'TOO_MANY_ATTEMPTS' },
    });
    await findButton(page, 'Enviar link').click();
    await page.getByText('Muitas tentativas.', { exact: false }).waitFor();
    await expectUsable(page, 'too many attempts');

    const reset = await openPublic(width, RESET);
    await findField(reset, 'Senha nova').fill('curta');
    await findButton(reset, 'Salvar senha').click();
    await reset.getByText('Use pelo menos 10 caracteres.').waitFor();
    await expectUsable(reset, 'short password');

    await expectUsable(await openPublic(width, '/recuperar-senha/nao-existe'), 'link that is over');
    await expectUsable(await openPublic(width, '/entrar?senha=trocada'), 'password changed');
  });

  it.each(WIDTHS)(`${TITLE}: accepting with the keyboard at %i px`, async (width) => {
    setLink('new_account');
    const page = await openPublic(width, INVITATION);
    await type(page, 'Seu nome', 'André Luz');
    await type(page, 'Crie uma senha', 'uma-senha-longa');
    await press(page, findButton(page, 'Aceitar convite'));
    await page.waitForURL('**/painel/pedidos');

    setLink('existing_account');
    const existing = await openPublic(width, INVITATION);
    await type(existing, 'Sua senha', PASSWORD);
    await existing.keyboard.press('Enter');
    await existing.waitForURL('**/painel/pedidos');

    // Accepted, the link is over: another one, to get to the recovery of the password.
    setLink('existing_account');
    const forgot = await openPublic(width, INVITATION);
    await press(forgot, forgot.getByRole('link', { name: 'Esqueci a senha' }));
    await forgot.waitForURL('**/recuperar-senha');
  });

  it.each(WIDTHS)(`${TITLE}: recovering the password with the keyboard at %i px`, async (width) => {
    const page = await openPublic(width, '/recuperar-senha');
    await type(page, 'E-mail', 'marina@exemplo.com');
    await press(page, findButton(page, 'Enviar link'));
    await page.getByText('Confira seu e-mail').waitFor();
    await expectFocusOn(page, findButton(page, 'Enviar link'));

    const reset = await openPublic(width, RESET);
    await type(reset, 'Senha nova', 'uma-senha-longa');
    await press(reset, findButton(reset, 'Salvar senha'));
    await reset.getByText('Senha trocada.', { exact: false }).waitFor();
  });
});
