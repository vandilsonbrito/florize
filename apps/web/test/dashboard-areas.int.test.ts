import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, OWNER, SIGNED_IN, STAFF } from './fake-api';

const OPEN_AREAS = [
  ['/painel/pedidos', 'Pedidos'],
  ['/painel/produtos', 'Produtos'],
  ['/painel/agenda', 'Agenda'],
] as const;
const OWNER_AREAS = [
  ['/painel/areas', 'Áreas de entrega', 'as áreas de entrega'],
  ['/painel/equipe', 'Equipe', 'a equipe'],
  ['/painel/configuracoes', 'Configurações', 'as configurações'],
] as const;

describe('dashboard areas', () => {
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

  const open = (path: string) => browser.openPage({ ...SIGNED_IN, path });
  const readTitle = (page: Page) => page.getByRole('heading', { level: 1 }).innerText();
  const findMenu = (page: Page) => page.getByRole('complementary');

  /** The menu with the current page, the names and the button to leave. */
  async function expectMenu(page: Page, currentPage: string[], person: string): Promise<void> {
    const menu = findMenu(page);
    expect(await menu.locator('[aria-current="page"]').allInnerTexts()).toEqual(currentPage);
    expect(await menu.innerText()).toContain('Casa Jacinta');
    expect(await menu.innerText()).toContain(person);
    expect(await menu.getByRole('button', { name: 'Sair', exact: true }).isVisible()).toBe(true);
  }

  it.each([...OPEN_AREAS, ...OWNER_AREAS.map(([path, title]) => [path, title] as const)])(
    'AUTH-51 AUTH-68 shows the menu and the title to the owner: %s',
    async (path, title) => {
      const page = await open(path);

      expect(await readTitle(page)).toBe(title);
      expect(await page.title()).toBe(title);
      await expectMenu(page, [title], 'Marina Lopes, dona ou dono');
      expect(api.received('GET /api/v1/me')).toHaveLength(1);
    },
  );

  it.each(OPEN_AREAS)('AUTH-68 opens to the staff: %s', async (path, title) => {
    api.person = STAFF;

    const page = await open(path);

    expect(await readTitle(page)).toBe(title);
    await expectMenu(page, [title], 'Tiago Reis, funcionária ou funcionário');
  });

  it.each(OWNER_AREAS)(
    'AUTH-48 tells the staff who can open the area: %s',
    async (path, title, area) => {
      api.person = STAFF;

      const page = await open(path);

      expect(await readTitle(page)).toBe(`Só a dona ou o dono pode abrir ${area}`);
      const content = await page.getByRole('main').innerText();
      expect(content).toContain(
        'Você entrou como funcionária ou funcionário. Peça a Marina para fazer a mudança.',
      );
      expect(await page.getByRole('heading', { name: title, exact: true }).count()).toBe(0);
      await expectMenu(page, [], 'Tiago Reis, funcionária ou funcionário');
    },
  );

  it('AUTH-50 goes back to the orders', async () => {
    api.person = STAFF;
    const page = await open('/painel/equipe');

    await page.getByRole('link', { name: 'Voltar aos pedidos' }).click();

    await page.waitForURL('**/painel/pedidos');
    expect(await readTitle(page)).toBe('Pedidos');
  });

  it('AUTH-48 AUTH-51 follows a new role in the next area, without a reload', async () => {
    const page = await open('/painel/pedidos');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.documentElement.setAttribute('data-kept', ''));
    api.person = { ...OWNER, store: { ...OWNER.store!, role: 'staff', ownerName: 'Célia Prado' } };

    await findMenu(page).getByRole('link', { name: 'Equipe' }).click();

    await page.getByRole('heading', { name: /Só a dona ou o dono/ }).waitFor();
    expect(await page.getByRole('main').innerText()).toContain('Peça a Célia para');
    await expectMenu(page, [], 'Marina Lopes, funcionária ou funcionário');
    expect(await page.locator('html[data-kept]').count()).toBe(1);
  });
});
