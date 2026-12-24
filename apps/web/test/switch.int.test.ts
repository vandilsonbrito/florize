import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Switch', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openSwitch(name: string) {
    const page = await browser.openPage();
    const control = findExample(page, 'switch').getByRole('switch', { name, exact: true });
    const read = async () => [
      await control.innerText(),
      await control.getAttribute('aria-checked'),
    ];
    return { page, control, read };
  }

  it('DSYS-66 changes the text and aria-checked, with the mouse and the keyboard', async () => {
    const { page, control, read } = await openSwitch('Zínias do campo à venda');
    expect(await read()).toEqual(['Desligado', 'false']);

    await control.click();
    expect(await read()).toEqual(['Ligado', 'true']);

    await page.keyboard.press('Space');
    expect(await read()).toEqual(['Desligado', 'false']);
  });

  it('DSYS-66 does not change while it is unavailable', async () => {
    const { control, read } = await openSwitch('Retirada na loja');

    await control.click({ force: true });

    expect(await control.isDisabled()).toBe(true);
    expect(await read()).toEqual(['Ligado', 'true']);
  });

  it('has the height of the design', async () => {
    const { control } = await openSwitch('Zínias do campo à venda');

    expect((await control.boundingBox())?.height).toBe(44);
  });
});
