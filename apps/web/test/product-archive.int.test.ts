import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { isFocused, waitForForm } from './forms';

const LIST = '/painel/produtos';
const ARCHIVE = 'PUT /api/v1/products/tulipas/archive';

describe('archiving a product', () => {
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

  async function open(path = `${LIST}/tulipas`): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);
    await waitForForm(page);
    return page;
  }

  const findOpener = (page: Page) =>
    page.getByRole('main').getByRole('button', { name: 'Arquivar produto' }).first();
  const findDialog = (page: Page) => page.getByRole('alertdialog');
  const findConfirm = (page: Page) =>
    findDialog(page).getByRole('button', { name: /Arquivar produto|Arquivando/ });
  const findKeep = (page: Page) => findDialog(page).getByRole('button', { name: 'Manter produto' });

  it('PROD-46 names the product and the three effects, before archiving', async () => {
    const page = await open();

    await findOpener(page).click();

    const dialog = findDialog(page);
    expect(await dialog.getByRole('heading').innerText()).toBe('Arquivar Tulipas?');
    const text = await dialog.innerText();
    expect(text).toContain('Ele sai da lista e da vitrine.');
    expect(text).toContain('Os pedidos que já existem continuam.');
    expect(text).toContain('Não dá para desfazer.');
    expect(api.received(ARCHIVE)).toEqual([]);
  });

  it('PROD-46 has no archive button on a new product', async () => {
    const page = await open(`${LIST}/novo`);

    expect(await page.getByRole('button', { name: 'Arquivar produto' }).count()).toBe(0);
  });

  it('PROD-47 archives and goes back to the list without the product', async () => {
    const page = await open();
    await findOpener(page).click();

    await findConfirm(page).click();

    await page.waitForURL((url) => url.pathname === LIST);
    await page.getByRole('table').waitFor();
    expect(api.received(ARCHIVE)).toHaveLength(1);
    expect(await page.getByRole('row').filter({ hasText: 'Tulipas' }).count()).toBe(0);
    expect(await page.getByRole('main').locator('header div p').innerText()).toBe(
      '6 arranjos, 5 à venda',
    );
  });

  it.each([
    ['the button', (page: Page) => findKeep(page).click()],
    ['Esc', (page: Page) => page.keyboard.press('Escape')],
  ])('PROD-48 closes without archiving, with %s', async (_name, giveUp) => {
    const page = await open();
    await findOpener(page).click();

    await giveUp(page);

    await expect.poll(() => findDialog(page).count()).toBe(0);
    expect(api.received(ARCHIVE)).toEqual([]);
    expect(await isFocused(findOpener(page))).toBe(true);
    expect(new URL(page.url()).pathname).toBe(`${LIST}/tulipas`);
  });

  it('PROD-47 sends once, and does not close while sending', async () => {
    const page = await open();
    await findOpener(page).click();
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(ARCHIVE, { status: 204, after });

    await findConfirm(page).click();
    await expect.poll(() => findConfirm(page).innerText()).toBe('Arquivando');
    await findConfirm(page).click({ force: true });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await findKeep(page).click({ force: true });
    await page.waitForTimeout(300);

    expect(await findDialog(page).isVisible()).toBe(true);
    expect(api.received(ARCHIVE)).toHaveLength(1);
    answer();
    await page.waitForURL((url) => url.pathname === LIST);
  });

  it('PROD-47 keeps the window open and says that it failed', async () => {
    const page = await open();
    api.answer(ARCHIVE, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    await findOpener(page).click();

    await findConfirm(page).click();

    const alert = findDialog(page).getByRole('alert');
    await alert.waitFor();
    expect(await alert.innerText()).toBe(
      'Não foi possível arquivar o produto agora. Tente de novo.',
    );
    // The old message leaves with the window.
    await findKeep(page).click();
    await findOpener(page).click();
    expect(await alert.count()).toBe(0);
  });

  it('PROD-66 gives the focus to the title of the list after archiving', async () => {
    const page = await open();
    await findOpener(page).click();

    await findConfirm(page).click();
    await page.waitForURL((url) => url.pathname === LIST);
    await page.getByRole('table').waitFor();

    await expect
      .poll(() => isFocused(page.getByRole('heading', { level: 1, name: 'Produtos' })))
      .toBe(true);
  });
});
