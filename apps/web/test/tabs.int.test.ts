import type { Locator } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Tabs', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  const findTab = (example: Locator, name: string) => example.getByRole('tab', { name });

  /** The open tab, and the content that belongs to it. */
  async function readOpenTab(example: Locator) {
    const tab = example.getByRole('tab', { selected: true });
    const name = await tab.innerText();
    const panel = example.getByRole('tabpanel', { name });
    return { name, content: await panel.innerText() };
  }

  it('DSYS-68 marks the tab and shows its content when someone clicks it', async () => {
    const page = await browser.openPage();
    const example = findExample(page, 'tabs');
    expect(await readOpenTab(example)).toEqual({
      name: 'Dados',
      content: 'Cravos rosa, R$ 48,00',
    });

    await findTab(example, 'Fotos').click();

    await expect
      .poll(() => readOpenTab(example))
      .toEqual({ name: 'Fotos', content: 'Nenhuma foto enviada' });
    expect(await example.getByRole('tab', { selected: true }).count()).toBe(1);
    expect(await example.getByRole('tabpanel').count()).toBe(1);
    const panelId = await example.getByRole('tabpanel').getAttribute('id');
    expect(await findTab(example, 'Fotos').getAttribute('aria-controls')).toBe(panelId);
  });

  it('DSYS-69 goes to the next tab with the arrows, around the ends too', async () => {
    const page = await browser.openPage();
    const example = findExample(page, 'tabs');
    const readFocused = () => page.evaluate(() => document.activeElement?.textContent);
    await findTab(example, 'Dados').focus();

    for (const [key, name] of [
      ['ArrowRight', 'Fotos'],
      ['ArrowRight', 'Histórico'],
      ['ArrowRight', 'Dados'],
      ['ArrowLeft', 'Histórico'],
      ['ArrowLeft', 'Fotos'],
    ] as const) {
      await page.keyboard.press(key);

      await expect.poll(async () => (await readOpenTab(example)).name).toBe(name);
      expect(await readFocused()).toBe(name);
    }
  });

  it('DSYS-69 has only the open tab in the way of the Tab key, and then its content', async () => {
    const page = await browser.openPage();
    const example = findExample(page, 'tabs');
    await findTab(example, 'Dados').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await readOpenTab(example)).name).toBe('Fotos');

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe(
      'tabpanel',
    );

    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Fotos');
  });

  it('has a touch area of at least 44 by 44 px', async () => {
    const page = await browser.openPage();
    const tabs = await findExample(page, 'tabs').getByRole('tab').all();
    expect(tabs).toHaveLength(3);

    for (const tab of tabs) {
      const box = await tab.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });

    const { right, isCut } = await findTab(findExample(page, 'tabs'), 'Fotos').evaluate((tab) => {
      tab.textContent = 'a'.repeat(100);
      return {
        right: tab.getBoundingClientRect().right,
        isCut: tab.scrollWidth > tab.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
