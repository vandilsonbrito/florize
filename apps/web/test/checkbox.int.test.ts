import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Checkbox and RadioGroup', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it('DSYS-65 toggles when someone clicks the text', async () => {
    const page = await browser.openPage();
    const example = findExample(page, 'checkbox');
    const checkbox = example.getByRole('checkbox', { name: 'Enviar com cartão' });
    const text = example.getByText('Enviar com cartão');
    expect(await checkbox.isChecked()).toBe(false);

    await text.click();
    expect(await checkbox.isChecked()).toBe(true);

    await text.click();
    expect(await checkbox.isChecked()).toBe(false);
  });

  it('DSYS-65 chooses one option of the group when someone clicks its text', async () => {
    const page = await browser.openPage();
    const group = findExample(page, 'checkbox').getByRole('group', { name: 'Quem vai receber?' });
    const other = group.getByRole('radio', { name: 'Outra pessoa, é um presente' });
    const self = group.getByRole('radio', { name: 'Eu mesmo' });
    expect(await other.isChecked()).toBe(true);

    await group.getByText('Eu mesmo').click();

    expect(await self.isChecked()).toBe(true);
    expect(await other.isChecked()).toBe(false);
  });

  it('has a line of 44 px that answers to the click', async () => {
    const page = await browser.openPage();
    const label = findExample(page, 'checkbox').locator('label', { hasText: 'Enviar com cartão' });

    expect((await label.boundingBox())?.height).toBe(44);
  });
});
