import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, MARINA, SIGNED_IN, STAFF, staffMember, type Invitation } from './fake-api';

const PATH = '/painel/equipe';
const GET_MEMBERS = 'GET /api/v1/team/members?page=1&pageSize=100';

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

  it('TEAM-55 says which row is the person who is looking', async () => {
    const page = await open();

    expect((await readRows(page)).map(([, , , action]) => action === 'Você')).toEqual([
      true,
      false,
      false,
      false,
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
});
