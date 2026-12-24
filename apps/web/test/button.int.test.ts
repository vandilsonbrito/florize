import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Button', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** The form of the example saves when it is sent, and stays saving until "Terminar". */
  async function openForm() {
    const page = await browser.openPage();
    const example = findExample(page, 'button');
    const readCount = () => example.getByRole('status').innerText();
    return { page, example, readCount };
  }

  async function readWidth(page: Page, name: string): Promise<number> {
    const box = await findExample(page, 'button').getByRole('button', { name }).boundingBox();
    return box?.width ?? 0;
  }

  it('DSYS-60 keeps the width, shows "Salvando" and is busy while it saves', async () => {
    const { page, example } = await openForm();
    const width = await readWidth(page, 'Salvar');
    expect(width).toBeGreaterThan(0);

    await example.getByRole('button', { name: 'Salvar' }).click();

    const saving = example.getByRole('button', { name: 'Salvando', exact: true });
    await saving.waitFor();
    expect(await saving.innerText()).toBe('Salvando');
    expect(await saving.getAttribute('aria-busy')).toBe('true');
    expect(await readWidth(page, 'Salvando')).toBe(width);

    await example.getByRole('button', { name: 'Terminar' }).click();
    await example.getByRole('button', { name: 'Salvar' }).waitFor();
    expect(await readWidth(page, 'Salvar')).toBe(width);
    expect(await example.locator('[aria-busy]').count()).toBe(0);
  });

  it('DSYS-61 does nothing while it saves, with the mouse or the keyboard', async () => {
    const { page, example, readCount } = await openForm();
    await example.getByRole('button', { name: 'Salvar' }).click();
    const saving = example.getByRole('button', { name: 'Salvando' });
    await saving.waitFor();
    expect(await readCount()).toBe('Acionado 1 vez');

    await saving.click({ force: true });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');

    expect(await readCount()).toBe('Acionado 1 vez');
    // The keyboard user stays where they were.
    expect(await saving.evaluate((button) => button === document.activeElement)).toBe(true);
    // The button was only waiting: it works again.
    await example.getByRole('button', { name: 'Terminar' }).click();
    await example.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(readCount).toBe('Acionado 2 vezes');
  });

  it('DSYS-61 does nothing while it is unavailable', async () => {
    const { page, example, readCount } = await openForm();
    const unavailable = example.getByRole('button', { name: 'Indisponível' });

    await unavailable.click({ force: true });
    await unavailable.focus();
    await page.keyboard.press('Enter');

    expect(await unavailable.isDisabled()).toBe(true);
    expect(await readCount()).toBe('Acionado 0 vezes');
  });

  it.each([
    ['Usar este horário', 54],
    ['Iniciar preparo', 44],
    ['Novo produto', 44],
  ])('has at least the height of the design: %s', async (name, height) => {
    const page = await browser.openPage();
    const control = findExample(page, 'button')
      .getByText(name)
      .locator('xpath=ancestor-or-self::*[self::a or self::button]');

    expect((await control.boundingBox())?.height).toBe(height);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });
    const button = findExample(page, 'button').getByRole('button', { name: 'Iniciar preparo' });

    const { right, isCut } = await button.evaluate((element) => {
      const text = element.querySelector('span');
      if (text) text.textContent = 'a'.repeat(100);
      return {
        right: element.getBoundingClientRect().right,
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
