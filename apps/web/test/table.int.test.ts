import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Table', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  const findRegion = (page: Page) =>
    findExample(page, 'table', 'sheet').getByRole('region', { name: 'Exemplo de tabela' });

  const readWidths = (page: Page) =>
    findRegion(page).evaluate((region) => ({
      visible: region.clientWidth,
      content: region.scrollWidth,
      window: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
    }));

  it('DSYS-81 scrolls inside its own space, and the page does not', async () => {
    const page = await browser.openPage({ width: 320 });

    const widths = await readWidths(page);
    expect(widths.content).toBe(380);
    expect(widths.visible).toBeLessThan(widths.content);
    expect(widths.page).toBe(widths.window);

    // The last column comes into view, with the page in the same place.
    const lastCell = findRegion(page).getByRole('cell', { name: 'R$ 15,00' });
    const readRight = async () => {
      const box = await lastCell.boundingBox();
      return (box?.x ?? 0) + (box?.width ?? 0);
    };
    expect(await readRight()).toBeGreaterThan(320);
    await findRegion(page).evaluate((region) => region.scrollBy({ left: 1000 }));
    expect(await readRight()).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
  });

  it('DSYS-81 scrolls with the keyboard', async () => {
    const page = await browser.openPage({ width: 320 });
    const region = findRegion(page);

    await region.focus();
    await page.keyboard.press('ArrowRight');

    await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  });

  it('DSYS-81 uses the whole space when there is room', async () => {
    const page = await browser.openPage();

    const widths = await readWidths(page);

    expect(widths.content).toBe(widths.visible);
    expect(widths.visible).toBeGreaterThan(380);
  });
});
