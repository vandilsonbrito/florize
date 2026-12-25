import type { Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

const WITHOUT_ACTION = 'Marcar pedido 1036 como pronto';
const WITH_ACTION = 'Remover Cravos rosa';

describe('Toast', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** Opens a toast with the keyboard, so the mouse is not over it by accident. */
  async function openToast(button: string, width?: number) {
    const page = await browser.openPage({ clockStoppedAt: '2027-05-07T13:00:00Z', width });
    const example = findExample(page, 'toast');
    const region = example.getByRole('status');
    const readToast = () => region.innerText();
    // Screen readers only announce a text that enters a region that was already there.
    expect(await region.count()).toBe(1);
    expect(await readToast()).toBe('');

    await example.getByRole('button', { name: button }).press('Enter');
    await expect.poll(readToast).not.toBe('');
    return { page, example, region, readToast };
  }

  /**
   * React handles a move of the mouse in later tasks of the page. Without this wait, the clock could
   * move before the count stops or goes on. Each message goes to the end of the queue of tasks.
   */
  async function waitForReact(page: Page) {
    await page.evaluate(async () => {
      for (let turn = 0; turn < 5; turn += 1) {
        await new Promise((resolve) => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = resolve;
          port2.postMessage(null);
        });
      }
    });
  }

  /** The toast stays until the last millisecond of this time, and then goes away. */
  async function expectToLast(page: Page, readToast: () => Promise<string>, milliseconds: number) {
    await page.clock.runFor(milliseconds - 1);
    expect(await readToast()).not.toBe('');
    await page.clock.runFor(1);
    await expect.poll(readToast).toBe('');
  }

  it('DSYS-75 goes away after 8 seconds', async () => {
    const { page, readToast } = await openToast(WITHOUT_ACTION);

    await expectToLast(page, readToast, 8_000);
  });

  it('DSYS-75 counts 8 seconds again for another toast', async () => {
    const { page, example, readToast } = await openToast(WITHOUT_ACTION);
    await page.clock.runFor(5_000);

    await example.getByRole('button', { name: WITH_ACTION }).press('Enter');
    await expect.poll(readToast).toContain('Cravos rosa');

    await expectToLast(page, readToast, 8_000);
  });

  it('DSYS-76 stops the count while the mouse is over it, and then goes on', async () => {
    const { page, region, readToast } = await openToast(WITHOUT_ACTION);
    await page.clock.runFor(5_000);

    await region.hover();
    await waitForReact(page);
    await page.clock.runFor(60_000);
    expect(await readToast()).not.toBe('');
    await page.mouse.move(0, 0);
    await waitForReact(page);

    await expectToLast(page, readToast, 3_000);
  });

  it('DSYS-76 stops the count while it has the focus, and then goes on', async () => {
    const { page, example, region, readToast } = await openToast(WITH_ACTION);
    await page.clock.runFor(5_000);

    await region.getByRole('button', { name: 'Desfazer' }).focus();
    await page.clock.runFor(60_000);
    expect(await readToast()).not.toBe('');
    await example.getByRole('button', { name: WITH_ACTION }).focus();

    await expectToLast(page, readToast, 3_000);
  });

  it('DSYS-76 stays stopped when the mouse leaves and the focus stays', async () => {
    const { page, region, readToast } = await openToast(WITH_ACTION);
    await region.getByRole('button', { name: 'Desfazer' }).focus();
    await region.hover();
    await waitForReact(page);
    await page.mouse.move(0, 0);
    await waitForReact(page);

    await page.clock.runFor(60_000);

    expect(await readToast()).not.toBe('');
  });

  it('DSYS-76 stays stopped when another toast takes its place under the mouse', async () => {
    const { page, example, region, readToast } = await openToast(WITHOUT_ACTION);
    await region.hover();
    await waitForReact(page);

    await example.getByRole('button', { name: WITH_ACTION }).press('Enter');
    await expect.poll(readToast).toContain('Cravos rosa');
    await page.clock.runFor(60_000);
    expect(await readToast()).not.toBe('');
    await page.mouse.move(0, 0);
    await waitForReact(page);

    await expectToLast(page, readToast, 8_000);
  });

  it.each([
    ['the mouse', (button: Locator) => button.click()],
    ['the keyboard', (button: Locator) => button.press('Enter')],
  ])('DSYS-76 counts again after an action with %s closes the last toast', async (_, act) => {
    const { page, example, region, readToast } = await openToast(WITH_ACTION);
    await act(region.getByRole('button', { name: 'Desfazer' }));
    await expect.poll(readToast).toBe('');
    await page.mouse.move(0, 0);
    await waitForReact(page);

    await example.getByRole('button', { name: WITHOUT_ACTION }).press('Enter');
    await expect.poll(readToast).not.toBe('');

    await expectToLast(page, readToast, 8_000);
  });

  it('DSYS-77 tells the page about the action and goes away', async () => {
    const { example, region, readToast } = await openToast(WITH_ACTION);
    expect(await example.getByText('Desfeito 0 vezes').count()).toBe(1);

    await region.getByRole('button', { name: 'Desfazer' }).click();

    await expect.poll(readToast).toBe('');
    expect(await example.getByText('Desfeito 1 vez').count()).toBe(1);
  });

  it('DSYS-136 only confirms the new status of an order, without "Desfazer"', async () => {
    const { page, region, readToast } = await openToast(WITHOUT_ACTION);

    expect(await readToast()).toBe('Pedido 1036 marcado como pronto');
    expect(await region.getByRole('button').count()).toBe(0);
    // The same toast in the part with the captures, whose picture has the button.
    const sheet = findExample(page, 'toast', 'sheet');
    expect(await sheet.getByText('Pedido 1036 marcado como pronto').count()).toBe(1);
    expect(await sheet.getByRole('button').count()).toBe(0);
  });

  it('stays at the bottom, in the centre, inside a narrow window', async () => {
    const { page, region } = await openToast(WITH_ACTION, 320);
    await page.evaluate(() => window.scrollTo(0, 0));

    const { box, isCut } = await region.evaluate((element) => {
      const text = element.querySelector('span');
      if (text) text.textContent = 'a'.repeat(100);
      return {
        box: element.getBoundingClientRect(),
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(isCut).toBe(false);
    expect({ left: box.left, right: 320 - box.right, bottom: 720 - box.bottom }).toEqual({
      left: 16,
      right: 16,
      bottom: 16,
    });
  });

  it('leaves space for the message when the action has a long name', async () => {
    const { region } = await openToast(WITH_ACTION, 320);

    const widths = await region.evaluate((element) => {
      const button = element.querySelector('button');
      const message = element.querySelector('span');
      if (!button || !message) throw new Error('No message or no action');
      button.textContent = 'Devolver os cravos rosa ao carrinho';
      return {
        message: message.getBoundingClientRect().width,
        space: element.clientWidth - button.getBoundingClientRect().width,
      };
    });

    expect(widths.message).toBeGreaterThan(200);
    expect(widths.space).toBeGreaterThanOrEqual(0);
  });
});
