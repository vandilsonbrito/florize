import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, type Person } from './fake-api';
import { isFocused, waitForForm } from './forms';

const WIDTHS = [320, 640, 960];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// The longest the api accepts, without a space where the line could break.
const STORE = 'Floricultura'.padEnd(80, 'a');
const NAME = 'Marina'.padEnd(80, 'a');
const LONG_STORE = { name: STORE, slug: 'a'.repeat(50), ownerName: NAME };
const LONG_OWNER: Person = { user: { name: NAME }, store: { ...LONG_STORE, role: 'owner' } };
const LONG_STAFF: Person = { user: { name: NAME }, store: { ...LONG_STORE, role: 'staff' } };

const invalid = (...paths: string[]) => ({
  status: 422,
  body: {
    code: 'VALIDATION_FAILED',
    fields: paths.map((path) => ({ path, code: path === 'slug' ? 'INVALID_SLUG' : 'REQUIRED' })),
  },
});

describe('the store access pages, from 320 to 960 px', () => {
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

  async function open(options: PageOptions): Promise<Page> {
    const page = await browser.openPage(options);
    await page.waitForLoadState('networkidle');
    return page;
  }

  async function expectUsable(page: Page): Promise<void> {
    const [content, window] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(content).toBeLessThanOrEqual(window ?? 0);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
  }

  async function send(page: Page, button: string): Promise<void> {
    await page.getByRole('button', { name: button }).click();
  }

  it.each(WIDTHS)('AUTH-52 keeps /entrar usable with its errors at %i px', async (width) => {
    const page = await open({ path: '/entrar?sessao=encerrada', width });
    await waitForForm(page);
    await expectUsable(page);

    api.answer('POST /api/v1/session', { status: 401, body: { code: 'INVALID_CREDENTIALS' } });
    await page.getByLabel('E-mail').fill(`${'a'.repeat(64)}@exemplo.com`);
    await send(page, 'Entrar');
    await page.getByText('E-mail ou senha incorretos.').waitFor();
    await expectUsable(page);

    api.answer('POST /api/v1/session', invalid('email', 'password'));
    await send(page, 'Entrar');
    await page.getByText('Preencha este campo.').first().waitFor();
    await expectUsable(page);
  });

  it.each(WIDTHS)('AUTH-52 keeps /cadastro usable with its errors at %i px', async (width) => {
    const page = await open({ path: '/cadastro', width });
    await waitForForm(page);
    await expectUsable(page);
    await page.getByLabel('Nome da loja').fill(STORE);
    await page.getByLabel('Endereço da loja online').fill('a'.repeat(50));
    await page.getByLabel('Seu nome').fill(NAME);

    api.answer('POST /api/v1/signup', invalid('storeName', 'slug', 'name', 'email', 'password'));
    await send(page, 'Criar loja');
    await page.getByText('Preencha este campo.').first().waitFor();
    await expectUsable(page);

    api.answer('POST /api/v1/signup', {
      status: 409,
      body: { code: 'EMAIL_TAKEN', fields: [{ path: 'email', code: 'EMAIL_TAKEN' }] },
    });
    await send(page, 'Criar loja');
    await page.getByRole('link', { name: 'Recuperar a senha' }).waitFor();
    await expectUsable(page);
  });

  it.each(WIDTHS)('AUTH-52 keeps the menu usable with long names at %i px', async (width) => {
    api.person = LONG_OWNER;
    const owner = await open({ ...SIGNED_IN, path: '/painel/pedidos', width });
    expect(await owner.getByRole('complementary').innerText()).toContain(STORE);
    await expectUsable(owner);

    api.person = LONG_STAFF;
    const staff = await open({ ...SIGNED_IN, path: '/painel/equipe', width });
    expect(await staff.getByRole('main').innerText()).toContain(NAME);
    await expectUsable(staff);
  });

  const hasVisibleFocus = (page: Page) =>
    page.evaluate(() => {
      const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!);
      return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2;
    });

  /** Goes forward with Tab until the control. Every stop on the way shows where the focus is. */
  async function tabTo(page: Page, control: Locator): Promise<void> {
    for (let stops = 0; stops < 20; stops += 1) {
      await page.keyboard.press('Tab');
      expect(await hasVisibleFocus(page)).toBe(true);
      if (await isFocused(control)) return;
    }
    throw new Error(`Tab never got to ${control.toString()}`);
  }

  async function typeIn(page: Page, label: string, value: string): Promise<void> {
    await tabTo(page, page.getByLabel(label, { exact: true }));
    await page.keyboard.type(value);
  }

  async function press(page: Page, control: Locator): Promise<void> {
    await tabTo(page, control);
    await page.keyboard.press('Enter');
  }

  it.each(WIDTHS)('AUTH-52 signs up with the keyboard alone at %i px', async (width) => {
    api.person = null;
    const page = await open({ path: '/cadastro', width });
    await waitForForm(page);

    await typeIn(page, 'Nome da loja', 'Casa Jacinta');
    await typeIn(page, 'Endereço da loja online', 'casa-jacinta');
    await typeIn(page, 'Seu nome', 'Marina Lopes');
    await typeIn(page, 'E-mail', 'marina@exemplo.com');
    await typeIn(page, 'Senha', 'uma senha de teste');
    await press(page, page.getByRole('button', { name: 'Criar loja' }));

    await page.waitForURL('**/painel/agenda');
  });

  it.each(WIDTHS)('AUTH-52 signs in, moves and signs out with keys at %i px', async (width) => {
    const page = await open({ path: '/entrar', width });
    await waitForForm(page);

    await typeIn(page, 'E-mail', 'marina@exemplo.com');
    await typeIn(page, 'Senha', 'uma senha de teste');
    await press(page, page.getByRole('button', { name: 'Entrar' }));
    await page.waitForURL('**/painel/pedidos');
    await page.waitForLoadState('networkidle');

    await press(page, page.getByRole('link', { name: 'Produtos' }));
    await page.getByRole('heading', { level: 1, name: 'Produtos' }).waitFor();
    await press(page, page.getByRole('button', { name: 'Sair' }));
    await page.waitForURL('**/entrar');
  });
});
