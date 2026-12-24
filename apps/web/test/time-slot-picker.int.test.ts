import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

// Far from the store, where it is already the next day.
const FAR_FROM_THE_STORE = { timezoneId: 'Pacific/Kiritimati' };

describe('TimeSlotPicker', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** It opens on a Thursday that sold out, with nothing selected, for a cart of 3 arrangements. */
  async function openExample() {
    const page = await browser.openPage(FAR_FROM_THE_STORE);
    const example = findExample(page, 'time-slot-picker');
    return {
      example,
      clickButton: (name: string) => example.getByRole('button', { name }).click(),
      readPressed: () => example.locator('[aria-pressed="true"]').allInnerTexts(),
      readStatus: () => example.getByRole('status').innerText(),
    };
  }

  it('DSYS-84 shows the slots of the chosen day and selects the first that serves the cart', async () => {
    const { example, clickButton, readPressed, readStatus } = await openExample();
    const day = example.getByRole('group', { name: 'Sexta, 7 de maio' });
    expect(await readPressed()).toEqual([]);
    expect(await day.count()).toBe(0);

    await clickButton('sex. 7 de maio, Com vaga');

    await day.waitFor();
    const slots = (await day.getByRole('button').allInnerTexts()).map(toOneLine);
    expect(slots).toEqual([
      '8h às 10h Só 2 vagas, você precisa de 3',
      '10h às 12h 3 vagas, selecionado',
      '14h às 16h 8 vagas',
    ]);
    expect((await readPressed()).map(toOneLine)).toEqual(['sex. 7 de maio, Com vaga', slots[1]]);
    expect(await readStatus()).toContain('Escolha: 2027-05-07, 10h às 12h');
  });

  it('DSYS-85 marks the chosen slot with a check and "selecionado", and tells the screen', async () => {
    const { example, clickButton, readPressed, readStatus } = await openExample();
    await clickButton('sex. 7 de maio, Com vaga');

    await clickButton('14h às 16h');

    const chosen = example.getByRole('button', { name: '14h às 16h 8 vagas, selecionado' });
    await chosen.waitFor();
    expect(await chosen.locator('.lucide-circle-check').isVisible()).toBe(true);
    expect((await readPressed()).map(toOneLine)).toEqual([
      'sex. 7 de maio, Com vaga',
      '14h às 16h 8 vagas, selecionado',
    ]);
    expect(await readStatus()).toContain('Escolha: 2027-05-07, 14h às 16h');
  });

  it('DSYS-89 tells the screen that the person wants another date', async () => {
    const { clickButton, readStatus } = await openExample();
    expect(await readStatus()).toContain('"Outra data" acionado 0 vezes');

    await clickButton('Outra data');

    await expect.poll(readStatus).toContain('"Outra data" acionado 1 vez');
  });

  it('DSYS-138 strikes through a slot past its lead time and does not let it be chosen', async () => {
    const { example, readStatus } = await openExample();
    const slot = example.getByRole('button', { name: 'Prazo encerrado' });

    await slot.click({ force: true });

    expect(await slot.isDisabled()).toBe(true);
    const line = slot.getByText('8h às 10h');
    expect(await line.evaluate((text) => getComputedStyle(text).textDecorationLine)).toBe(
      'line-through',
    );
    expect(await readStatus()).toContain('Escolha: nenhuma');
  });

  it('never breaks "Esgotado" in the middle, even in the narrowest window', async () => {
    const page = await browser.openPage({ width: 320 });
    const note = findExample(page, 'time-slot-picker', 'sheet').getByText('Esgotado').first();

    const lines = await note.evaluate((text) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getClientRects().length;
    });

    expect(lines).toBe(1);
  });

  it.each([
    [320, 'Com vaga'],
    [320, 'Outra data'],
    [360, 'Com vaga'],
    [360, 'Outra data'],
  ])('keeps, in a window of %i px, "%s" away from the border', async (width, text) => {
    const page = await browser.openPage({ width });
    const note = findExample(page, 'time-slot-picker', 'sheet').getByText(text).first();

    const space = await note.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const button = element.closest('button')?.getBoundingClientRect();
      return range.getBoundingClientRect().left - (button?.left ?? NaN);
    });

    expect(space).toBeGreaterThanOrEqual(6);
  });
});

/** `innerText` breaks the line between two blocks. */
function toOneLine(text: string): string {
  return text.replace(/\s+/g, ' ');
}
