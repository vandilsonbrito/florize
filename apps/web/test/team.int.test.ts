import type { Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, MARINA, SIGNED_IN, STAFF, staffMember, type Invitation } from './fake-api';
import { isFocused, readDescription } from './forms';

const PATH = '/painel/equipe';
const GET_MEMBERS = 'GET /api/v1/team/members?page=1&pageSize=100';
const POST_INVITATION = 'POST /api/v1/team/invitations';
const DELETE_JULIO = 'DELETE /api/v1/team/members/julio';
const RESEND = 'POST /api/v1/team/invitations/convite-andre/resend';
const CANCEL = 'DELETE /api/v1/team/invitations/convite-andre';
const CHANGED = 'Este convite mudou. A lista foi atualizada.';

const people = (count: number) => [
  MARINA,
  ...Array.from({ length: count - 1 }, (_, index) => staffMember(`p${index}`, `Pessoa ${index}`)),
];

const invitations = (count: number): Invitation[] =>
  Array.from({ length: count }, (_, index) => ({ id: `c${index}`, email: `c${index}@x.com` }));

describe('the team', () => {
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

  const findRows = (page: Page) => page.getByRole('main').locator('tbody tr');
  const readRows = async (page: Page) =>
    Promise.all(
      (await findRows(page).all()).map(async (row) =>
        (await row.locator('th, td').allInnerTexts()).map((text) => text.trim()),
      ),
    );
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findEmail = (page: Page) => page.getByLabel('E-mail', { exact: true });
  const readSubtitle = (page: Page) => page.getByRole('main').locator('header p').innerText();

  it('TEAM-16 shows the people and the open invitations of the store', async () => {
    const page = await open();

    const main = page.getByRole('main');
    expect(await main.getByRole('heading', { level: 1 }).innerText()).toBe('Equipe');
    expect(await main.locator('thead th').allInnerTexts()).toEqual(['Nome', 'E-mail', 'Papel', '']);
    expect((await readRows(page)).map(([name, email]) => [name, email])).toEqual([
      ['Marina Lopes', 'marina@exemplo.com'],
      ['Júlio Peres', 'julio@exemplo.com'],
      ['Tainá Rocha', 'taina@exemplo.com'],
      ['Convite enviado', 'andre@exemplo.com'],
    ]);
    expect(await main.getByRole('heading', { level: 2 }).allInnerTexts()).toEqual([
      'O que a dona ou o dono pode fazer',
      'O que funcionários podem fazer',
    ]);
    expect(await main.innerText()).toContain(
      'Tudo: pedidos, cancelamentos, produtos, agenda, áreas, equipe e configurações.',
    );
    expect(await main.innerText()).toContain(
      'Ver os pedidos e a agenda, avançar o preparo e marcar um produto como indisponível. Não cancelam, não estornam e não mudam a loja.',
    );
  });

  it('TEAM-81 names the role of each row', async () => {
    const page = await open();

    expect((await readRows(page)).map(([, , role]) => role)).toEqual([
      'Dona ou dono',
      'Funcionária ou funcionário',
      'Funcionária ou funcionário',
      'Funcionária ou funcionário',
    ]);
  });

  it('TEAM-16 writes the role in the medium weight of the design', async () => {
    const page = await open();

    const role = page.getByText('Dona ou dono', { exact: true });
    expect(await role.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('500');
  });

  it('TEAM-55 says which row is the person who is looking, without a way to remove', async () => {
    const page = await open();

    expect((await readRows(page)).slice(0, 3).map(([, , , action]) => action)).toEqual([
      'Você',
      'Remover',
      'Remover',
    ]);
  });

  it.each([
    [1, 0, '1 pessoa'],
    [2, 0, '2 pessoas'],
    [1, 1, '1 pessoa, 1 convite aberto'],
    [3, 2, '3 pessoas, 2 convites abertos'],
  ])('TEAM-17 counts %i people and %i invitations', async (members, open_, subtitle) => {
    api.members = people(members);
    api.invitations = invitations(open_);

    const page = await open();

    expect(await readSubtitle(page)).toBe(subtitle);
  });

  it('TEAM-25 shows every person and invitation, beyond one page of the api', async () => {
    api.members = people(101);
    api.invitations = invitations(101);

    const page = await open();

    expect(await findRows(page).count()).toBe(202);
    expect(await readSubtitle(page)).toBe('101 pessoas, 101 convites abertos');
  });

  it('TEAM-72 shows only the row of the owner in a new store', async () => {
    api.members = [MARINA];
    api.invitations = [];

    const page = await open();

    expect(await findRows(page).count()).toBe(1);
    expect(await findButton(page, 'Convidar pessoa').isVisible()).toBe(true);
  });

  it('TEAM-27 does not ask for the team of who works in the store', async () => {
    api.person = STAFF;

    const page = await open();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe(
      'Só a dona ou o dono pode abrir a equipe',
    );
    expect(api.requests.filter(({ route }) => route.includes('/team/'))).toEqual([]);
  });

  it('TEAM-71 offers to try again when the list does not load', async () => {
    api.answer(GET_MEMBERS, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();
    const retry = page.getByRole('button', { name: 'Tentar de novo' });
    await retry.waitFor();

    api.followContractOn(GET_MEMBERS);
    await retry.click();

    await findRows(page).first().waitFor();
    expect(await findRows(page).count()).toBe(4);
  });

  it.each([320, 960, 1280])(
    'TEAM-69 keeps each button inside its cell, also while it sends, at %i px',
    async (width) => {
      const page = await open(width);
      const readOutside = () =>
        page.locator('tbody button:visible').evaluateAll((buttons) =>
          buttons
            .filter((button) => {
              const cell = button.closest('td')!.getBoundingClientRect();
              const box = button.getBoundingClientRect();
              return box.left < cell.left || box.right > cell.right;
            })
            .map((button) => button.textContent),
        );
      expect(await readOutside()).toEqual([]);

      api.hold = new Promise<void>(() => {});
      await page.getByRole('button', { name: 'Reenviar convite' }).click();
      await page.locator('tbody [aria-busy="true"]').waitFor();
      expect(await readOutside()).toEqual([]);
    },
  );

  it('TEAM-69 scrolls the table inside its space, without pushing the page', async () => {
    const page = await open(320);

    const widths = await page.evaluate(() => {
      const region = document.querySelector('[role="region"]')!;
      const root = document.documentElement;
      return {
        region: [region.scrollWidth, region.clientWidth],
        page: [root.scrollWidth, root.clientWidth],
      };
    });
    expect(widths.region[0]).toBeGreaterThan(widths.region[1]!);
    expect(widths.page[0]).toBe(widths.page[1]);
  });

  async function openInvite(): Promise<Page> {
    const page = await open();
    await findButton(page, 'Convidar pessoa').click();
    return page;
  }

  async function invite(email: string): Promise<Page> {
    const page = await openInvite();
    await findEmail(page).fill(email);
    await findButton(page, 'Enviar convite').click();
    return page;
  }

  it('TEAM-18 asks only for the e-mail and says that the person joins as staff', async () => {
    const page = await openInvite();

    expect(await page.getByRole('main').locator('input').count()).toBe(1);
    expect(await isFocused(findEmail(page))).toBe(true);
    expect(await page.getByRole('main').innerText()).toContain(
      'A pessoa entra como funcionária ou funcionário.',
    );
  });

  it('TEAM-19 shows the new invitation and the new count without loading the page again', async () => {
    const page = await openInvite();
    await page.evaluate(() => Object.assign(window, { isTheSamePage: true }));

    await findEmail(page).fill('bia@exemplo.com');
    await findEmail(page).press('Enter');

    await page.getByText('3 pessoas, 2 convites abertos').waitFor();
    expect((await readRows(page)).at(-1)!.slice(0, 2)).toEqual([
      'Convite enviado',
      'bia@exemplo.com',
    ]);
    expect(await page.evaluate(() => 'isTheSamePage' in window)).toBe(true);
    expect(await findEmail(page).count()).toBe(0);
    expect(await isFocused(findButton(page, 'Convidar pessoa'))).toBe(true);
    expect(api.received(POST_INVITATION).map(({ body }) => JSON.parse(body))).toEqual([
      { email: 'bia@exemplo.com' },
    ]);
  });

  it('TEAM-19 keeps the new invitation after going to another page and back', async () => {
    const page = await invite('bia@exemplo.com');
    await page.getByText('3 pessoas, 2 convites abertos').waitFor();

    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.getByRole('heading', { name: 'Pedidos' }).waitFor();
    await page.goBack();

    await page.getByRole('heading', { name: 'Equipe' }).waitFor();
    await findRows(page).first().waitFor();
    expect(await findRows(page).count()).toBe(5);
  });

  it('TEAM-26 sends one invitation for a double click', async () => {
    const page = await openInvite();
    await findEmail(page).fill('bia@exemplo.com');
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await findButton(page, 'Enviar convite').dblclick();
    await findEmail(page).press('Enter');
    answer();

    await page.getByText('3 pessoas, 2 convites abertos').waitFor();
    expect(api.received(POST_INVITATION)).toHaveLength(1);
  });

  it.each([
    ['TEAM-22', '', 'Preencha este campo.'],
    ['TEAM-22', 'bia', 'Confira o e-mail. Exemplo: nome@exemplo.com.'],
    ['TEAM-77', 'julio@exemplo.com', 'Esta pessoa já está na equipe.'],
    ['TEAM-78', 'andre@exemplo.com', 'Já existe um convite aberto para este e-mail.'],
  ])('%s keeps "%s" in the field and says why', async (_, email, message) => {
    const page = await invite(email);

    await page.getByText(message).waitFor();
    expect(await findEmail(page).inputValue()).toBe(email);
    expect(await readDescription(findEmail(page))).toContain(message);
    expect(await isFocused(findEmail(page))).toBe(true);
    expect(await findRows(page).count()).toBe(4);
  });

  it('TEAM-78 shows the invitation that another tab has sent', async () => {
    const page = await openInvite();
    api.invitations = [...api.invitations, { id: 'convite-bia', email: 'bia@exemplo.com' }];

    await findEmail(page).fill('bia@exemplo.com');
    await findButton(page, 'Enviar convite').click();

    await page.getByText('3 pessoas, 2 convites abertos').waitFor();
    expect(await findRows(page).count()).toBe(5);
    expect(await findEmail(page).inputValue()).toBe('bia@exemplo.com');
  });

  it('TEAM-19 keeps what was typed when the invitation cannot be sent', async () => {
    api.answer(POST_INVITATION, { status: 500, body: { code: 'INTERNAL_ERROR' } });

    const page = await invite('bia@exemplo.com');

    await page.getByText('Não foi possível enviar o convite agora. Tente de novo.').waitFor();
    expect(await findEmail(page).inputValue()).toBe('bia@exemplo.com');
  });

  it('TEAM-18 closes the form and gives the focus back to the button', async () => {
    const page = await openInvite();

    await findButton(page, 'Fechar').click();

    expect(await findEmail(page).count()).toBe(0);
    expect(await isFocused(findButton(page, 'Convidar pessoa'))).toBe(true);
  });

  const findRow = (page: Page, text: string) => findRows(page).filter({ hasText: text });
  const findRemove = (page: Page) =>
    findRow(page, 'julio@exemplo.com').getByRole('button', { name: 'Remover', exact: true });
  const findDialog = (page: Page) => page.getByRole('alertdialog');

  async function askToRemove(): Promise<Page> {
    const page = await open();
    await findRemove(page).click();
    await findDialog(page).waitFor();
    return page;
  }

  it('TEAM-47 asks with the name and says that the access ends at once', async () => {
    const page = await askToRemove();

    expect(await findDialog(page).getByRole('heading').innerText()).toBe('Remover Júlio Peres?');
    expect(await findDialog(page).innerText()).toContain(
      'Essa pessoa perde o acesso à loja na hora.',
    );
    expect(api.received(DELETE_JULIO)).toEqual([]);
  });

  it.each([
    ['the Esc key', (page: Page) => page.keyboard.press('Escape')],
    ['"Não remover agora"', (page: Page) => findButton(page, 'Não remover agora').click()],
  ])('TEAM-49 keeps the person and returns the focus with %s', async (_, giveUp) => {
    const page = await askToRemove();

    await giveUp(page);

    await findDialog(page).waitFor({ state: 'hidden' });
    expect(await isFocused(findRemove(page))).toBe(true);
    expect(api.received(DELETE_JULIO)).toEqual([]);
    expect(await findRows(page).count()).toBe(4);
  });

  it('TEAM-48 removes the person, counts again and takes the focus to the title', async () => {
    const page = await askToRemove();

    await findButton(page, 'Remover acesso').click();

    await page.getByText('2 pessoas, 1 convite aberto').waitFor();
    expect(await findRow(page, 'julio@exemplo.com').count()).toBe(0);
    expect(await findDialog(page).count()).toBe(0);
    expect(await isFocused(page.getByRole('heading', { name: 'Equipe' }))).toBe(true);
    expect(api.received(DELETE_JULIO)).toHaveLength(1);
  });

  it('TEAM-48 keeps the person out after going to another page and back', async () => {
    const page = await askToRemove();
    await findButton(page, 'Remover acesso').click();
    await page.getByText('2 pessoas, 1 convite aberto').waitFor();

    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.getByRole('heading', { name: 'Pedidos' }).waitFor();
    await page.goBack();

    await findRows(page).first().waitFor();
    expect(await findRows(page).count()).toBe(3);
  });

  it('TEAM-48 keeps the person and says why when the api refuses', async () => {
    api.answer(DELETE_JULIO, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await askToRemove();

    await findButton(page, 'Remover acesso').click();

    await findDialog(page)
      .getByText('Não foi possível remover a pessoa agora. Tente de novo.')
      .waitFor();
    expect(await findRows(page).count()).toBe(4);
  });

  const findResend = (page: Page) => findButton(page, 'Reenviar convite');
  const findCancel = (page: Page) => findButton(page, 'Cancelar convite');
  const findTitle = (page: Page) => page.getByRole('heading', { name: 'Equipe' });

  async function askToCancel(): Promise<Page> {
    const page = await open();
    await findCancel(page).click();
    await findDialog(page).waitFor();
    return page;
  }

  /** As if the person had accepted while the page was open. */
  function acceptInvitation(): void {
    api.invitations = [];
    api.members = [...api.members, staffMember('andre', 'André Luz')];
  }

  it('TEAM-24 sends the invitation again, says so and keeps the row', async () => {
    const page = await open();

    await findResend(page).press('Enter');

    await page.getByText('Convite reenviado.').waitFor();
    await page.waitForLoadState('networkidle');
    expect(await findRows(page).count()).toBe(4);
    expect(await readSubtitle(page)).toBe('3 pessoas, 1 convite aberto');
    expect(await isFocused(findResend(page))).toBe(true);
    expect(api.received(RESEND)).toHaveLength(1);

    await findResend(page).click();
    await expect
      .poll(() => api.received(`${RESEND.replace('/resend', '-novo/resend')}`).length)
      .toBe(1);
  });

  it('TEAM-24 sends one e-mail for a double click', async () => {
    const page = await open();
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await findResend(page).dblclick();
    answer();

    await page.getByText('Convite reenviado.').waitFor();
    expect(api.requests.filter(({ route }) => route.endsWith('/resend'))).toHaveLength(1);
  });

  it('TEAM-24 says when the invitation cannot be sent again', async () => {
    api.answer(RESEND, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();

    await findResend(page).click();

    await page.getByText('Não foi possível reenviar o convite agora. Tente de novo.').waitFor();
  });

  it.each([
    ['sending again', async (page: Page) => findResend(page).click()],
    [
      'cancelling',
      async (page: Page) => {
        await findCancel(page).click();
        await findButton(page, 'Cancelar o convite').click();
      },
    ],
  ])('TEAM-80 warns and reads the list again when %s is refused', async (_, act) => {
    const page = await open();
    acceptInvitation();

    await act(page);

    await page.getByText('4 pessoas', { exact: true }).waitFor();
    expect(await page.getByRole('alert').filter({ hasText: CHANGED }).isVisible()).toBe(true);
    expect(await findDialog(page).count()).toBe(0);
    expect(await findRow(page, 'andre@exemplo.com').innerText()).toContain('André Luz');
    expect(await isFocused(findTitle(page))).toBe(true);
  });

  it('TEAM-82 asks with the e-mail and says that the link stops working', async () => {
    const page = await askToCancel();

    expect(await findDialog(page).getByRole('heading').innerText()).toBe(
      'Cancelar o convite de andre@exemplo.com?',
    );
    expect(await findDialog(page).innerText()).toContain('O link enviado para de funcionar.');
    expect(api.received(CANCEL)).toEqual([]);
  });

  it.each([
    ['the Esc key', (page: Page) => page.keyboard.press('Escape')],
    ['"Manter convite"', (page: Page) => findButton(page, 'Manter convite').click()],
  ])('TEAM-86 keeps the invitation and returns the focus with %s', async (_, giveUp) => {
    const page = await askToCancel();

    await giveUp(page);

    await findDialog(page).waitFor({ state: 'hidden' });
    expect(await isFocused(findCancel(page))).toBe(true);
    expect(api.received(CANCEL)).toEqual([]);
    expect(await findRows(page).count()).toBe(4);
  });

  it('TEAM-83 cancels, counts again and takes the focus to the title', async () => {
    const page = await askToCancel();

    await findButton(page, 'Cancelar o convite').click();

    await page.getByText('3 pessoas', { exact: true }).waitFor();
    expect(await findRow(page, 'andre@exemplo.com').count()).toBe(0);
    expect(await isFocused(findTitle(page))).toBe(true);
    expect(api.received(CANCEL)).toHaveLength(1);
  });

  it('TEAM-83 keeps the invitation and says why when the api refuses', async () => {
    api.answer(CANCEL, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await askToCancel();

    await findButton(page, 'Cancelar o convite').click();

    await findDialog(page)
      .getByText('Não foi possível cancelar o convite agora. Tente de novo.')
      .waitFor();
    expect(await findRows(page).count()).toBe(4);
  });

  /** Every answer of the api waits until the returned function is called. */
  function holdAnswers(): () => void {
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));
    return answer;
  }

  const DIALOGS = [
    ['removal', findRemove, 'Remover acesso', 'Não remover agora', DELETE_JULIO],
    ['cancellation', findCancel, 'Cancelar o convite', 'Manter convite', CANCEL],
  ] as const;

  async function confirmHeld(opener: (page: Page) => Locator, confirm: string) {
    const page = await open();
    await opener(page).click();
    const answer = holdAnswers();
    await findButton(page, confirm).click();
    return { page, answer };
  }

  it.each(DIALOGS)(
    'TEAM-49 keeps the %s open while it is being sent',
    async (_, opener, confirm, keep) => {
      const { page, answer } = await confirmHeld(opener, confirm);

      // Twice: the browser closes a dialog on a second Esc that the page did not stop.
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await findButton(page, keep).click({ force: true });

      expect(await findDialog(page).isVisible()).toBe(true);
      expect(await findButton(page, keep).getAttribute('aria-disabled')).toBe('true');
      expect(
        await findDialog(page).evaluate((dialog) => dialog.contains(document.activeElement)),
      ).toBe(true);
      answer();
      await findDialog(page).waitFor({ state: 'hidden' });
    },
  );

  it.each(DIALOGS)(
    'TEAM-53 sends one %s for a double click',
    async (_, opener, confirm, __, route) => {
      const page = await open();
      await opener(page).click();
      const answer = holdAnswers();

      await findButton(page, confirm).dblclick();
      answer();

      await findDialog(page).waitFor({ state: 'hidden' });
      expect(api.received(route)).toHaveLength(1);
    },
  );

  it('TEAM-26 keeps the invitation form open while it is being sent', async () => {
    const page = await openInvite();
    await findEmail(page).fill('bia@exemplo.com');
    const answer = holdAnswers();
    await findButton(page, 'Enviar convite').click();

    await findButton(page, 'Fechar').click({ force: true });

    expect(await findEmail(page).inputValue()).toBe('bia@exemplo.com');
    expect(await findButton(page, 'Fechar').getAttribute('aria-disabled')).toBe('true');
    answer();
    await page.getByText('3 pessoas, 2 convites abertos').waitFor();
  });

  /** Leaves on the page the notice of a refused action. */
  async function openWithNotice(): Promise<Page> {
    api.answer(RESEND, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();
    await findResend(page).click();
    await findNotice(page).waitFor();
    return page;
  }

  const findNotice = (page: Page) =>
    page.getByText('Não foi possível reenviar o convite agora. Tente de novo.');

  it('TEAM-19 takes the old notice away when another person is invited', async () => {
    const page = await openWithNotice();
    await findButton(page, 'Convidar pessoa').click();
    await findEmail(page).fill('bia@exemplo.com');

    await findButton(page, 'Enviar convite').click();

    await page.getByText('3 pessoas, 2 convites abertos').waitFor();
    expect(await findNotice(page).count()).toBe(0);
  });

  it('TEAM-48 takes the old notice away when someone is removed', async () => {
    const page = await openWithNotice();
    await findRemove(page).click();

    await findButton(page, 'Remover acesso').click();

    await page.getByText('2 pessoas, 1 convite aberto').waitFor();
    expect(await findNotice(page).count()).toBe(0);
  });
});
