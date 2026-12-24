import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

const OPEN = 'Cancelar pedido';
const CONFIRM = 'Cancelar e estornar';
const KEEP = 'Manter pedido';

describe('ConfirmDialog', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openDialog(width?: number) {
    const page = await browser.openPage({ width });
    const example = findExample(page, 'confirm-dialog');
    const dialog = example.getByRole('alertdialog');
    expect(await dialog.count()).toBe(0);
    await example.getByRole('button', { name: OPEN }).click();
    await dialog.waitFor();
    return { page, example, dialog };
  }

  /** `BODY` when the focus is in no control. */
  const readFocus = (page: Page) =>
    page.evaluate(() => {
      const element = document.activeElement;
      return element instanceof HTMLButtonElement ? element.innerText : element?.tagName;
    });

  async function pressAndReadFocus(page: Page, key: string, times: number) {
    const visited = [];
    for (let i = 0; i < times; i++) {
      await page.keyboard.press(key);
      visited.push(await readFocus(page));
    }
    return visited;
  }

  it('DSYS-78 starts with the focus in the button that keeps everything', async () => {
    const { page } = await openDialog();

    await expect.poll(() => readFocus(page)).toBe(KEEP);
  });

  it('DSYS-79 keeps the focus inside, in both directions', async () => {
    const { page } = await openDialog();
    await expect.poll(() => readFocus(page)).toBe(KEEP);

    expect(await pressAndReadFocus(page, 'Tab', 4)).toEqual([CONFIRM, KEEP, CONFIRM, KEEP]);
    expect(await pressAndReadFocus(page, 'Shift+Tab', 3)).toEqual([CONFIRM, KEEP, CONFIRM]);
  });

  it('DSYS-79 keeps the focus inside after a click in the text', async () => {
    const { page, dialog } = await openDialog();
    const text = dialog.getByText('Não dá para desfazer');

    await text.click();
    expect(await pressAndReadFocus(page, 'Tab', 2)).toEqual([CONFIRM, KEEP]);
    await text.click();
    expect(await pressAndReadFocus(page, 'Shift+Tab', 2)).toEqual([KEEP, CONFIRM]);
  });

  it.each([
    ['Esc', (page: Page) => page.keyboard.press('Escape')],
    ['the button that keeps', (page: Page) => page.getByRole('button', { name: KEEP }).click()],
  ])('DSYS-80 closes without the action, and gives the focus back, with %s', async (_, close) => {
    const { page, example, dialog } = await openDialog();

    await close(page);

    await expect.poll(() => dialog.count()).toBe(0);
    await expect.poll(() => readFocus(page)).toBe(OPEN);
    expect(await example.getByText('Pedidos cancelados: 0').count()).toBe(1);
    // The page knows that it closed: the same button opens it again.
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    await expect.poll(() => readFocus(page)).toBe(KEEP);
  });

  it('does the action once and closes when the person confirms', async () => {
    const { page, example, dialog } = await openDialog();

    await dialog.getByRole('button', { name: CONFIRM }).click();

    await expect.poll(() => dialog.count()).toBe(0);
    expect(await example.getByText('Pedidos cancelados: 1').count()).toBe(1);
    await expect.poll(() => readFocus(page)).toBe(OPEN);
  });

  it('is announced with the question and the consequences', async () => {
    const { page, dialog } = await openDialog();

    expect(
      await page.getByRole('alertdialog', { name: 'Cancelar o pedido 1042?', exact: true }).count(),
    ).toBe(1);
    const description = await dialog.evaluate((element) => {
      const id = element.getAttribute('aria-describedby') ?? '';
      return document.getElementById(id)?.innerText;
    });
    expect(description).toMatch(/^Vamos solicitar o estorno .* Não dá para desfazer\.$/);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const { dialog } = await openDialog(320);

    const { left, right, isCut } = await dialog.evaluate((element) => {
      const title = element.querySelector('h2');
      if (title) title.textContent = 'a'.repeat(100);
      const box = element.getBoundingClientRect();
      return { left: box.left, right: box.right, isCut: element.scrollWidth > element.clientWidth };
    });

    expect({ left, right, isCut }).toEqual({ left: 16, right: 304, isCut: false });
  });
});
