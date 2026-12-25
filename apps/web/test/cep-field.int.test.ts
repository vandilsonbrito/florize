import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('CepField', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openCep() {
    const page = await browser.openPage();
    const example = findExample(page, 'cep-field');
    const cep = example.getByLabel('CEP de quem vai receber');
    return {
      page,
      cep,
      region: example.locator('[aria-live="polite"]'),
      moveCaret: (position: number) =>
        cep.evaluate((input: HTMLInputElement, at) => {
          input.focus();
          input.setSelectionRange(at, at);
        }, position),
      readCaret: () => cep.evaluate((input: HTMLInputElement) => input.selectionStart),
      readLookups: () => example.getByText(/^Consultado/).innerText(),
    };
  }

  it('DSYS-99 accepts only numbers, up to 8, and shows them as 80420-000', async () => {
    const { cep } = await openCep();

    await cep.pressSequentially('a8b0 4.20');
    expect(await cep.inputValue()).toBe('80420');
    await cep.pressSequentially('-0');
    expect(await cep.inputValue()).toBe('80420-0');
    await cep.pressSequentially('0x0');
    expect(await cep.inputValue()).toBe('80420-000');
    await cep.pressSequentially('9');
    expect(await cep.inputValue()).toBe('80420-000');
  });

  it('DSYS-99 keeps the cursor in place when someone edits the middle', async () => {
    const { page, cep, moveCaret, readCaret } = await openCep();
    await cep.fill('80420-000');

    // Right after the hyphen: it goes away together with the number before it.
    await moveCaret(6);
    await page.keyboard.press('Backspace');
    expect(await cep.inputValue()).toBe('80420-00');
    expect(await readCaret()).toBe(4);

    await page.keyboard.press('1');
    expect(await cep.inputValue()).toBe('80421-000');
    expect(await readCaret()).toBe(5);

    // Not accepted, so nothing moves.
    await page.keyboard.press('x');
    expect(await cep.inputValue()).toBe('80421-000');
    expect(await readCaret()).toBe(5);
  });

  it('DSYS-99 deletes the number after the cursor with the Delete key', async () => {
    const { page, cep, moveCaret, readCaret } = await openCep();
    await cep.fill('80420-123');

    // Right before the hyphen, and then in another place.
    await moveCaret(5);
    await page.keyboard.press('Delete');
    expect(await cep.inputValue()).toBe('80420-23');
    expect(await readCaret()).toBe(5);

    await moveCaret(1);
    await page.keyboard.press('Delete');
    expect(await cep.inputValue()).toBe('84202-3');
    expect(await readCaret()).toBe(1);
  });

  it('DSYS-100 asks for the lookup once, when the CEP reaches 8 numbers', async () => {
    const { page, cep, region, moveCaret, readLookups } = await openCep();

    await cep.pressSequentially('8042000');
    expect(await readLookups()).toBe('Consultado 0 vezes');
    await page.keyboard.press('0');
    expect(await readLookups()).toBe('Consultado 1 vez');

    // The ninth number changes nothing, the answer included.
    await page.keyboard.press('9');
    await page.keyboard.press('Tab');
    expect(await readLookups()).toBe('Consultado 1 vez');
    expect(await region.innerText()).toContain('Batel');

    await moveCaret(9);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('1');
    expect(await readLookups()).toBe('Consultado 2 vezes');
  });

  it('DSYS-101 shows the result in a region that was already in the page', async () => {
    const { cep, region } = await openCep();
    const element = await region.elementHandle();
    expect(await element?.innerText()).toBe('');

    await cep.pressSequentially('80420000');

    expect(await element?.innerText()).toBe('Batel, Curitiba. Entrega por R$\u00a018,00.');
    expect(await cep.getAttribute('aria-invalid')).toBeNull();
    expect(await cep.getAttribute('aria-describedby')).toBe(await element?.getAttribute('id'));
  });

  it('DSYS-101 marks the field when the result is an error', async () => {
    const { cep, region } = await openCep();

    await cep.pressSequentially('81900000');

    expect(await region.innerText()).toBe(
      'Não atendemos esta região. Confira o CEP ou escolha retirar na loja.',
    );
    expect(await cep.getAttribute('aria-invalid')).toBe('true');
  });
});
