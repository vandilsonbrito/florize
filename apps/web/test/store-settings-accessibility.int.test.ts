import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, OWNER, SETTINGS, SIGNED_IN } from './fake-api';
import { isFocused, waitForForm } from './forms';

const TITLE = 'CONF-38 works from 320 to 960 px, with the keyboard and without axe violations';
const WIDTHS = [320, 640, 960];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// The longest that the api accepts.
const SLUG = 'a'.repeat(50);
const TEXTS = {
  words: { name: 'Flor '.repeat(16).trim(), address: 'Rua das Flores '.repeat(14).slice(0, 200) },
  'one word': { name: 'a'.repeat(80), address: 'b'.repeat(200) },
};
const CASES = WIDTHS.flatMap((width) =>
  (['words', 'one word'] as const).map((text) => [width, text] as const),
);

describe('the store settings, from 320 to 960 px', () => {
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

  async function open(width: number, text: keyof typeof TEXTS = 'one word'): Promise<Page> {
    const { name, address } = TEXTS[text];
    api.settings = { ...SETTINGS, name, slug: SLUG, pickupAddress: address };
    api.person = { ...OWNER, store: { ...OWNER.store!, name, slug: SLUG } };
    const page = await browser.openPage({
      ...SIGNED_IN,
      path: '/painel/configuracoes',
      width,
    });
    pages.push(page);
    await waitForForm(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  /** Neither the page nor an open dialog scrolls to the side, and axe finds nothing. */
  async function expectUsable(page: Page, state: string): Promise<void> {
    const wider = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('dialog[open]')]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map((element) => element.tagName),
    );
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    const found = violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]);
    expect({ state, wider, found }).toEqual({ state, wider: [], found: [] });
  }

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

  const refusal = (status: number, code: string, fields: Record<string, string>) => ({
    status,
    body: { code, fields: Object.entries(fields).map(([path, code]) => ({ path, code })) },
  });

  it.each(CASES)(`${TITLE}: every state at %i px, with %s`, async (width, text) => {
    const page = await open(width, text);
    await expectUsable(page, 'normal');

    api.answer(
      'PUT /api/v1/store/settings',
      refusal(422, 'VALIDATION_FAILED', {
        name: 'REQUIRED',
        slug: 'INVALID_SLUG',
        phone: 'INVALID_PHONE',
        pickupAddress: 'TOO_LONG',
        timezone: 'INVALID_TIMEZONE',
        maxAdvanceDays: 'OUT_OF_RANGE',
      }),
    );
    await findButton(page, 'Salvar alterações').click();
    await page.getByText('Preencha este campo.').waitFor();
    await expectUsable(page, 'errors in the fields');

    await findField(page, 'Endereço da loja online').fill('b'.repeat(50));
    await findButton(page, 'Salvar alterações').click();
    await page.getByRole('alertdialog').waitFor();
    await expectUsable(page, 'warning about the address');
    await page.keyboard.press('Escape');

    api.answer(
      'PUT /api/v1/store/publication',
      refusal(409, 'STORE_INCOMPLETE', {
        phone: 'REQUIRED_TO_PUBLISH',
        pickupAddress: 'REQUIRED_TO_PUBLISH',
        deliveryMethod: 'REQUIRED_TO_PUBLISH',
      }),
    );
    await findButton(page, 'Publicar loja').click();
    await page.getByRole('link', { name: 'Ir para Áreas de entrega' }).waitFor();
    await expectUsable(page, 'what is missing in the card');

    api.answer('PUT /api/v1/store/publication', { status: 204 });
    await findButton(page, 'Publicar loja').click();
    await findButton(page, 'Despublicar loja').waitFor();
    await expectUsable(page, 'published');
  });

  const hasVisibleFocus = (page: Page) =>
    page.evaluate(() => {
      const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!);
      return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2;
    });

  /** Goes forward with Tab until the control. Every stop on the way shows where the focus is. */
  async function tabTo(page: Page, control: Locator): Promise<void> {
    for (let stops = 0; stops < 30; stops += 1) {
      await page.keyboard.press('Tab');
      // Past the last control, the focus leaves the page for one stop.
      if (await page.evaluate(() => document.activeElement === document.body)) continue;
      expect(await hasVisibleFocus(page)).toBe(true);
      if (await isFocused(control)) return;
    }
    throw new Error(`Tab never got to ${control.toString()}`);
  }

  async function press(page: Page, control: Locator): Promise<void> {
    await tabTo(page, control);
    await page.keyboard.press('Enter');
  }

  async function expectFocusOn(page: Page, control: Locator): Promise<void> {
    expect(await isFocused(control)).toBe(true);
    expect(await hasVisibleFocus(page)).toBe(true);
  }

  async function retype(page: Page, label: string, value: string): Promise<void> {
    await tabTo(page, findField(page, label));
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(value);
  }

  it.each(WIDTHS)(`${TITLE}: saving with the keyboard at %i px`, async (width) => {
    const page = await open(width);
    await retype(page, 'Nome da loja', 'Casa Jacinta');

    await press(page, findButton(page, 'Salvar alterações'));

    await page.getByText('Alterações salvas.').waitFor();
    await expectFocusOn(page, findButton(page, 'Salvar alterações'));
  });

  it.each(WIDTHS)(`${TITLE}: changing the address with the keyboard at %i px`, async (width) => {
    const page = await open(width);
    await retype(page, 'Endereço da loja online', 'casa-jacinta');
    const opener = findButton(page, 'Salvar alterações');

    await press(page, opener);
    await page.getByRole('alertdialog').waitFor();
    await expectFocusOn(page, findButton(page, 'Não trocar agora'));
    await page.keyboard.press('Escape');
    await expectFocusOn(page, opener);

    await page.keyboard.press('Enter');
    await page.getByRole('alertdialog').waitFor();
    await press(page, findButton(page, 'Trocar endereço'));

    await page.getByText('Alterações salvas.').waitFor();
    await expectFocusOn(page, opener);
  });

  it.each(WIDTHS)(`${TITLE}: publishing with the keyboard at %i px`, async (width) => {
    const page = await open(width);
    api.answer(
      'PUT /api/v1/store/publication',
      refusal(409, 'STORE_INCOMPLETE', { deliveryMethod: 'REQUIRED_TO_PUBLISH' }),
    );

    await press(page, findButton(page, 'Publicar loja'));

    // `alert` is what a screen reader announces at once.
    const alert = page.getByRole('alert').filter({ hasText: 'área de entrega' });
    await alert.waitFor();
    await expectFocusOn(page, findButton(page, 'Publicar loja'));
    await tabTo(page, alert.getByRole('link', { name: 'Ir para Áreas de entrega' }));

    api.answer('PUT /api/v1/store/publication', { status: 204 });
    await press(page, findButton(page, 'Publicar loja'));

    await findButton(page, 'Despublicar loja').waitFor();
    await expectFocusOn(page, findButton(page, 'Despublicar loja'));
  });
});
