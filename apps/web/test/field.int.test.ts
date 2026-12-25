import type { Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

const MESSAGE = 'Falta o final do e-mail, como .com.';

describe('Field', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** The example gives the error to the field at every key: only the field decides when to show it. */
  async function openEmail() {
    const page = await browser.openPage();
    const example = findExample(page, 'field');
    return { page, email: example.getByLabel('E-mail'), message: example.getByText(MESSAGE) };
  }

  async function leaveWithError(page: Page, email: Locator, message: Locator) {
    await email.pressSequentially('rafael@exemplo');
    await page.keyboard.press('Tab');
    await message.waitFor();
  }

  it('DSYS-62 shows the error below, with an icon, when the person leaves the field', async () => {
    const { page, email, message } = await openEmail();
    expect(await email.getAttribute('aria-invalid')).toBeNull();

    await leaveWithError(page, email, message);

    expect(await email.getAttribute('aria-invalid')).toBe('true');
    const described = page.locator(`[id="${await email.getAttribute('aria-describedby')}"]`);
    expect(await described.innerText()).toBe(MESSAGE);
    expect(await described.locator('svg').isVisible()).toBe(true);
    const field = await email.boundingBox();
    const error = await described.boundingBox();
    expect(error?.y).toBeGreaterThanOrEqual((field?.y ?? 0) + (field?.height ?? 0));
  });

  it('DSYS-62 shows the error after Enter, which sends a form without leaving the field', async () => {
    const { page, email, message } = await openEmail();

    await email.pressSequentially('rafael@exemplo');
    await page.keyboard.press('Enter');

    await message.waitFor();
    expect(await email.getAttribute('aria-invalid')).toBe('true');
  });

  it('DSYS-62 shows the error of a value that arrives without the focus in the field', async () => {
    const { email, message } = await openEmail();

    // What the browser does when it fills a whole form with the saved data of the person.
    await email.evaluate((input: HTMLInputElement) => {
      const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value') ?? {};
      set?.call(input, 'rafael@exemplo');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await message.waitFor();
    expect(await email.getAttribute('aria-invalid')).toBe('true');
  });

  it('DSYS-63 does not show a new error while the person types', async () => {
    const { email, message } = await openEmail();

    for (const letter of 'rafael@exemplo') {
      await email.press(letter);
      expect(await message.count()).toBe(0);
      expect(await email.getAttribute('aria-invalid')).toBeNull();
    }
  });

  it('DSYS-64 removes the error when the person corrects the value and leaves', async () => {
    const { page, email, message } = await openEmail();
    await leaveWithError(page, email, message);

    await email.press('End');
    await email.pressSequentially('.com');
    // Still there: nothing changes under the eyes of who types.
    expect(await message.isVisible()).toBe(true);
    await page.keyboard.press('Tab');

    await message.waitFor({ state: 'detached' });
    expect(await email.inputValue()).toBe('rafael@exemplo.com');
    expect(await email.getAttribute('aria-invalid')).toBeNull();
    expect(await email.getAttribute('aria-describedby')).toBeNull();
  });

  it.each([
    ['E-mail', 48],
    ['Nome de quem recebe', 52],
  ])('has the height of the design: %s', async (label, height) => {
    const page = await browser.openPage();
    const control = findExample(page, 'field').getByLabel(label);

    expect((await control.boundingBox())?.height).toBe(height);
  });
});
