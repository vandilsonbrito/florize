import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, OWNER, SIGNED_IN, STAFF, WITHOUT_STORE } from './fake-api';

const ORDERS = '/painel/pedidos';
const SESSION_ENDED = 'Sua sessão terminou';

describe('dashboard menu', () => {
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

  async function openOrders(): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: ORDERS });
    await waitForMenu(page);
    return page;
  }

  /** Waits until React answers to the menu. */
  async function waitForMenu(page: Page): Promise<void> {
    await page.waitForFunction(() => {
      const button = document.querySelector('aside button');
      return button !== null && Object.keys(button).some((key) => key.startsWith('__reactProps'));
    });
  }

  const findMenu = (page: Page) => page.getByRole('complementary');
  const readPath = (page: Page) => new URL(page.url()).pathname;
  const signOut = (page: Page) => findMenu(page).getByRole('button', { name: 'Sair' }).click();

  it('AUTH-51 shows the store, the person and the role, and marks the current page', async () => {
    const page = await openOrders();

    const text = await findMenu(page).innerText();
    expect(text).toContain('Casa Jacinta');
    expect(text).toContain('Marina Lopes, dona ou dono');
    expect(await findMenu(page).getByRole('link').count()).toBe(6);
    expect(await page.locator('[aria-current="page"]').allInnerTexts()).toEqual(['Pedidos']);
  });

  it('AUTH-51 names the role of the staff, with a shorter menu', async () => {
    api.person = STAFF;
    const page = await openOrders();

    expect(await findMenu(page).innerText()).toContain('Tiago Reis, funcionária ou funcionário');
    expect(await findMenu(page).getByRole('link').allInnerTexts()).toEqual([
      'Pedidos',
      'Produtos',
      'Agenda',
    ]);
  });

  it('AUTH-51 shows a new role and a new store name in the next page, without a reload', async () => {
    const page = await openOrders();
    await page.evaluate(() => document.documentElement.setAttribute('data-kept', ''));
    const store = { ...OWNER.store!, name: 'Casa Jacinta Centro', role: 'staff' as const };
    api.person = { ...OWNER, store };

    await findMenu(page).getByRole('link', { name: 'Pedidos' }).click();

    await findMenu(page).getByText('Casa Jacinta Centro').waitFor();
    expect(await findMenu(page).innerText()).toContain('Marina Lopes, funcionária ou funcionário');
    expect(await findMenu(page).getByRole('link').count()).toBe(3);
    expect(await page.locator('html[data-kept]').count()).toBe(1);
  });

  it('asks the api once for the whole page', async () => {
    await openOrders();

    expect(api.received('GET /api/v1/me')).toHaveLength(1);
  });

  it('AUTH-28 ends the session and opens /entrar, which says nothing about it', async () => {
    const page = await openOrders();

    await signOut(page);

    await page.waitForURL('**/entrar');
    expect(api.received('DELETE /api/v1/session')).toHaveLength(1);
    expect(await page.context().cookies()).toEqual([]);
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Entrar no painel');
    expect(await page.getByText(SESSION_ENDED).count()).toBe(0);
  });

  it('AUTH-28 does not show the dashboard with the back button of the browser', async () => {
    const page = await openOrders();
    // Two pages of the dashboard in the history, one of them opened without a full load.
    await findMenu(page).getByRole('link', { name: 'Agenda' }).click();
    await page.waitForURL('**/painel/agenda');
    await page.goto(`${browser.url}${ORDERS}`);
    await waitForMenu(page);
    // And one click after that load, so the memory of this page also has the dashboard.
    await findMenu(page).getByRole('link', { name: 'Agenda' }).click();
    await page.waitForURL('**/painel/agenda');
    await signOut(page);
    await page.waitForURL('**/entrar');

    for (let step = 0; step < 2; step += 1) {
      await page.goBack();
      await expect.poll(() => readPath(page)).toBe('/entrar');
      expect(await page.locator('body').innerText()).not.toContain('Casa Jacinta');
      expect(await page.locator('aside').count()).toBe(0);
    }
  });

  it('says that the person is still signed in when the api does not answer', async () => {
    const page = await openOrders();
    api.isOff = true;

    await signOut(page);

    await page.getByText('Não foi possível sair agora. Tente de novo.').waitFor();
    expect(readPath(page)).toBe(ORDERS);
  });

  it.each([
    ['no longer counts', () => Promise.resolve()],
    ['is gone', (page: Page) => page.context().clearCookies()],
  ])(
    'AUTH-33 leads to /entrar with a notice, on the next action, when the cookie %s',
    async (_, changeCookie) => {
      const page = await openOrders();
      api.person = null;
      await changeCookie(page);

      await findMenu(page).getByRole('link', { name: 'Pedidos' }).click();

      await expect.poll(() => readPath(page)).toBe('/entrar');
      expect(await page.getByRole('status').innerText()).toContain(SESSION_ENDED);
      expect(await page.locator('body').innerText()).not.toContain('Casa Jacinta');
    },
  );

  it.each([
    [
      'the session ended',
      () => (api.person = null),
      (page: Page) => page.getByRole('status').filter({ hasText: SESSION_ENDED }),
    ],
    [
      'the role is now staff',
      () => (api.person = STAFF),
      (page: Page) => page.getByText('Tiago Reis, funcionária ou funcionário'),
    ],
  ])('AUTH-33 AUTH-48 checks again on back and forward when %s', async (_, change, findResult) => {
    for (const move of ['goBack', 'goForward'] as const) {
      api.reset();
      const page = await browser.openPage({ ...SIGNED_IN, path: '/painel/configuracoes' });
      await waitForMenu(page);
      await findMenu(page).getByRole('link', { name: 'Agenda' }).click();
      await page.waitForURL('**/painel/agenda');
      if (move === 'goForward') {
        await page.goBack();
        await page.waitForURL('**/painel/configuracoes');
        await page.waitForLoadState('networkidle');
      }
      change();

      await page[move]();

      await findResult(page).waitFor({ timeout: 5_000 });
      await page.context().close();
    }
  });

  it.each(['/painel/nao-existe', '/painel/equipe/1'])(
    'AUTH-68 keeps the menu in an unknown address of the dashboard: %s',
    async (path) => {
      const page = await browser.openPage({ ...SIGNED_IN, path });
      await waitForMenu(page);

      expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe(
        'Página não encontrada',
      );
      expect(await page.getByRole('main').count()).toBe(1);
      expect(await findMenu(page).getByRole('link').count()).toBe(6);
      await signOut(page);
      await page.waitForURL('**/entrar');
    },
  );

  it('shows "Saindo" and ignores other clicks while it signs out', async () => {
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer('DELETE /api/v1/session', { status: 503, after });
    const page = await openOrders();
    const button = findMenu(page).locator('button[aria-busy="true"]');

    await findMenu(page).getByRole('button', { name: 'Sair' }).click();
    await button.waitFor({ timeout: 5_000 });
    expect(await button.innerText()).toBe('Saindo');
    // Without `force`, Playwright would wait for the button to be ready.
    await button.click({ force: true });
    answer();

    await page.getByText('Não foi possível sair agora. Tente de novo.').waitFor();
    expect(await findMenu(page).getByRole('button', { name: 'Sair' }).isEnabled()).toBe(true);
    expect(api.received('DELETE /api/v1/session')).toHaveLength(1);
  });

  it.each([
    ['AUTH-33', 'the session ended', null, '/entrar'],
    ['AUTH-44', 'the link was revoked', WITHOUT_STORE, '/sem-loja'],
  ])(
    '%s does not bring the dashboard back with the back button after %s',
    async (_, __, person, destination) => {
      const page = await openOrders();
      api.person = person;
      await findMenu(page).getByRole('link', { name: 'Produtos' }).click();
      await expect.poll(() => readPath(page)).toBe(destination);
      await page.getByRole('heading', { level: 1 }).waitFor();

      await page.goBack();

      await expect.poll(() => readPath(page), { timeout: 5_000 }).toBe(destination);
      await expect.poll(() => page.locator('aside').count()).toBe(0);
      expect(await page.locator('body').innerText()).not.toContain('Casa Jacinta');
    },
  );
});
