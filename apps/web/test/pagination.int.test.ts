import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Pagination', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** The example has 12 pages, starts in the first one and tells how many times it changed. */
  async function openExample(width?: number) {
    const page = await browser.openPage({ width });
    const example = findExample(page, 'pagination');
    const findButton = (name: string) => example.getByRole('button', { name, exact: true });
    return {
      page,
      example,
      findButton,
      readStatus: () => example.getByRole('status').innerText(),
      readCurrent: () => example.locator('[aria-current="page"]').allInnerTexts(),
    };
  }

  it('DSYS-70 marks the chosen page and tells the screen', async () => {
    const { findButton, readCurrent, readStatus } = await openExample();
    expect(await readCurrent()).toEqual(['1']);

    await findButton('3').click();

    await expect.poll(readStatus).toBe('Página 3 de 12, 1 troca');
    expect(await readCurrent()).toEqual(['3']);
  });

  it('DSYS-70 goes to the page before and to the page after with the arrows', async () => {
    const { findButton, readCurrent, readStatus } = await openExample();

    await findButton('Próxima página').click();
    await expect.poll(readStatus).toBe('Página 2 de 12, 1 troca');
    expect(await readCurrent()).toEqual(['2']);

    await findButton('Página anterior').click();
    await expect.poll(readStatus).toBe('Página 1 de 12, 2 trocas');
    expect(await readCurrent()).toEqual(['1']);
  });

  it('DSYS-71 stays in the first page', async () => {
    const { page, findButton, readCurrent, readStatus } = await openExample();
    const previous = findButton('Página anterior');
    expect(await previous.getAttribute('aria-disabled')).toBe('true');

    // Playwright waits for a button that is not disabled, unless it is told to go on.
    await previous.click({ force: true });
    await page.keyboard.press('Enter');

    expect(await readStatus()).toBe('Página 1 de 12, 0 trocas');
    expect(await readCurrent()).toEqual(['1']);
    // The keyboard user stays where they were.
    expect(await previous.evaluate((button) => button === document.activeElement)).toBe(true);
  });

  it('DSYS-72 stays in the last page', async () => {
    const { page, findButton, readCurrent, readStatus } = await openExample();
    await findButton('12').click();
    await expect.poll(readStatus).toBe('Página 12 de 12, 1 troca');
    const next = findButton('Próxima página');
    expect(await next.getAttribute('aria-disabled')).toBe('true');

    await next.click({ force: true });
    await page.keyboard.press('Enter');

    expect(await readStatus()).toBe('Página 12 de 12, 1 troca');
    expect(await readCurrent()).toEqual(['12']);
    expect(await next.evaluate((button) => button === document.activeElement)).toBe(true);
  });

  it('breaks the line of the numbers in a narrow window, with 44 by 44 px each', async () => {
    const { example } = await openExample(320);
    const buttons = await example.getByRole('button').all();
    expect(buttons).toHaveLength(14);

    for (const button of buttons) {
      const box = await button.boundingBox();
      expect(box).toMatchObject({ width: 44, height: 44 });
      expect((box?.x ?? 0) + 44).toBeLessThanOrEqual(320);
    }
  });
});
