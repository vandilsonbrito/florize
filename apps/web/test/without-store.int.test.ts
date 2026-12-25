import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, WITHOUT_STORE } from './fake-api';
import { waitForForm } from './forms';

const TITLE = 'Sua conta não participa de nenhuma loja';
const DASHBOARD = [
  '/painel',
  '/painel/pedidos',
  '/painel/produtos',
  '/painel/agenda',
  '/painel/areas',
  '/painel/equipe',
  '/painel/configuracoes',
  '/painel/nao-existe',
];

describe('/sem-loja', () => {
  const api = new FakeApi();
  let browser: TestBrowser;

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.person = WITHOUT_STORE;
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  const readPath = (page: Page) => new URL(page.url()).pathname;
  const readTitle = (page: Page) => page.getByRole('heading', { level: 1 }).innerText();

  async function openPage(): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: '/sem-loja' });
    await page.waitForLoadState('networkidle');
    return page;
  }

  it('AUTH-63 explains the account without a store after the sign in', async () => {
    const page = await browser.openPage({ path: '/entrar' });
    await waitForForm(page);
    await page.getByLabel('E-mail').fill('tiago@exemplo.com');
    await page.getByLabel('Senha', { exact: true }).fill('senha-do-tiago');

    await page.getByRole('button', { name: 'Entrar' }).click();

    await page.waitForURL('**/sem-loja');
    expect(await readTitle(page)).toBe(TITLE);
    expect(await page.getByRole('link', { name: 'Cadastrar minha loja' }).isVisible()).toBe(true);
    expect(await page.getByRole('button', { name: 'Sair' }).isVisible()).toBe(true);
  });

  it.each(DASHBOARD)('AUTH-69 opens in the place of the dashboard: %s', async (path) => {
    const page = await browser.openPage({ ...SIGNED_IN, path });

    expect(readPath(page)).toBe('/sem-loja');
    expect(await readTitle(page)).toBe(TITLE);
    expect(await page.getByRole('complementary').count()).toBe(0);
  });

  it('AUTH-64 opens the short sign up', async () => {
    const page = await openPage();

    await page.getByRole('link', { name: 'Cadastrar minha loja' }).click();

    await page.waitForURL('**/cadastro');
    expect(await page.locator('label').allInnerTexts()).toEqual([
      'Nome da loja',
      'Endereço da loja online',
    ]);
  });

  it('AUTH-63 signs out', async () => {
    const page = await openPage();

    await page.getByRole('button', { name: 'Sair' }).click();

    await page.waitForURL('**/entrar');
    expect(api.received('DELETE /api/v1/session')).toHaveLength(1);
    expect(await page.context().cookies()).toEqual([]);
  });

  it('says that the person is still signed in when the api does not answer', async () => {
    const page = await openPage();
    api.isOff = true;

    await page.getByRole('button', { name: 'Sair' }).click();

    await page.getByText('Não foi possível sair agora. Tente de novo.').waitFor();
    expect(readPath(page)).toBe('/sem-loja');
  });

  it('leads who has no session to /entrar, and who has a store to the orders', async () => {
    expect(readPath(await browser.openPage({ path: '/sem-loja' }))).toBe('/entrar');

    api.reset();
    expect(readPath(await openPage())).toBe('/painel/pedidos');
  });
});
