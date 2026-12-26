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

  /** The button below the field, which notes the click that reaches it. */
  async function watchButton(page: Page) {
    const button = findExample(page, 'field').getByRole('button', { name: 'Salvar e-mail' });
    await button.evaluate((element) =>
      element.addEventListener('click', () => (element.dataset.clicked = 'true')),
    );
    return button;
  }

  /** Holds the mouse down on the button until the field has lost the focus. */
  async function pressButton(page: Page, button: Locator) {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error('The button is not visible.');
    // Near the lower edge: a button that goes up leaves this point.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 4);
    await page.mouse.down();
    await button.and(page.locator(':focus')).waitFor();
  }

  const wasClicked = (button: Locator) => button.getAttribute('data-clicked');

  it('DSYS-64 keeps the button in place while it is clicked, then removes the error', async () => {
    const { page, email, message } = await openEmail();
    const button = await watchButton(page);
    await leaveWithError(page, email, message);
    await email.press('End');
    await email.pressSequentially('.com');

    await pressButton(page, button);
    await page.mouse.up();

    await message.waitFor({ state: 'detached' });
    expect(await wasClicked(button)).toBe('true');
  });

  it('DSYS-62 shows the new error only after the click that left the field', async () => {
    const { page, email, message } = await openEmail();
    const button = await watchButton(page);
    await email.pressSequentially('rafael@exemplo');

    await pressButton(page, button);
    expect(await message.count()).toBe(0);
    await page.mouse.up();

    await message.waitFor();
    expect(await wasClicked(button)).toBe('true');
  });

  it('DSYS-62 has the new error in place when the click acts, as a form needs', async () => {
    const { page, email } = await openEmail();
    const button = await watchButton(page);
    await button.evaluate(
      (element, input) =>
        element.addEventListener('click', () => {
          element.dataset.sawError = String(input?.getAttribute('aria-invalid') === 'true');
        }),
      await email.elementHandle(),
    );
    await email.pressSequentially('rafael@exemplo');

    await pressButton(page, button);
    await page.mouse.up();

    expect(await button.getAttribute('data-saw-error')).toBe('true');
  });

  it('DSYS-64 removes the error when the mouse is released outside the window', async () => {
    const { page, email, message } = await openEmail();
    const button = await watchButton(page);
    await leaveWithError(page, email, message);
    await email.press('End');
    await email.pressSequentially('.com');

    await pressButton(page, button);
    await page.mouse.move(-20, -20);
    await page.mouse.up();

    await message.waitFor({ state: 'detached' });
    expect(await wasClicked(button)).toBeNull();
  });

  it('DSYS-64 keeps the button in place while it is touched', async () => {
    const page = await browser.openPage({ hasTouch: true });
    const example = findExample(page, 'field');
    const email = example.getByLabel('E-mail');
    const message = example.getByText(MESSAGE);
    const button = await watchButton(page);
    await leaveWithError(page, email, message);
    await email.press('End');
    await email.pressSequentially('.com');

    await button.tap({ position: { x: 20, y: 40 } });

    await message.waitFor({ state: 'detached' });
    expect(await wasClicked(button)).toBe('true');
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
