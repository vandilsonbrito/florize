import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('ScheduleEditor', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** One day of the example, in which the time from 10h to 12h has 10 vacancies and 7 taken. */
  async function openDay() {
    const page = await browser.openPage();
    const example = findExample(page, 'schedule-editor');
    const day = example.getByRole('region', { name: 'Vagas em 7 de maio' });
    const cell = day.getByRole('textbox', { name: 'Vagas, sexta, 10h às 12h' });
    return {
      page,
      cell,
      readStatus: () => example.getByRole('status').innerText(),
      isInvalid: async () => (await cell.getAttribute('aria-invalid')) === 'true',
    };
  }

  it('DSYS-122 shows the vacancies without a way to change them', async () => {
    const page = await browser.openPage();
    const region = findExample(page, 'schedule-editor').getByRole('region', {
      name: 'Agenda só para ver',
    });

    const cells = await region
      .locator('tr')
      .evaluateAll((rows) =>
        (rows as HTMLTableRowElement[]).map((row) => [...row.cells].map((cell) => cell.innerText)),
      );
    expect(cells).toEqual([
      ['Horário', 'qui.', 'sex.'],
      ['10h às 12h', '10\n4 reserv.', '10\n7 reserv.'],
      ['14h às 16h', '8\n2 reserv.', 'Fechado'],
    ]);
    expect(await region.locator('input, button, select, [contenteditable]').count()).toBe(0);
  });

  it('DSYS-123 marks the cell and tells the conflict when someone leaves it', async () => {
    const { page, cell, readStatus, isInvalid } = await openDay();
    expect(await readStatus()).toBe('Nenhum conflito');
    expect(await isInvalid()).toBe(false);

    await cell.fill('5');
    await page.keyboard.press('Tab');

    await expect.poll(isInvalid).toBe(true);
    expect(await cell.inputValue()).toBe('5');
    expect(await readStatus()).toBe('sexta, 10h às 12h: 5 vagas para 7 reservados');
  });

  it('DSYS-123 does not accuse a number that is still being typed', async () => {
    const { page, cell, readStatus, isInvalid } = await openDay();
    await cell.selectText();

    await page.keyboard.press('1');
    expect(await cell.inputValue()).toBe('1');
    expect(await isInvalid()).toBe(false);
    expect(await readStatus()).toBe('Nenhum conflito');

    await page.keyboard.press('2');
    await page.keyboard.press('Tab');
    expect(await cell.inputValue()).toBe('12');
    expect(await isInvalid()).toBe(false);
    expect(await readStatus()).toBe('Nenhum conflito');
  });

  it('DSYS-123 removes the mark when the number is as many as the reserved ones', async () => {
    const { page, cell, readStatus, isInvalid } = await openDay();
    await cell.fill('6');
    await page.keyboard.press('Tab');
    await expect.poll(isInvalid).toBe(true);

    await cell.fill('7');
    // The mark and the message leave together.
    expect(await isInvalid()).toBe(true);
    await page.keyboard.press('Tab');

    await expect.poll(isInvalid).toBe(false);
    expect(await readStatus()).toBe('Nenhum conflito');
  });

  it('scrolls inside its own space in a narrow window, with the keyboard too', async () => {
    const page = await browser.openPage({ width: 320 });
    const week = findExample(page, 'schedule-editor').getByRole('region', {
      name: 'Vagas por semana',
    });

    await week.focus();
    await page.keyboard.press('ArrowRight');

    await expect.poll(() => week.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  it('has fields with a touch area of at least 44 by 44 px', async () => {
    const { cell } = await openDay();

    expect(await cell.boundingBox()).toMatchObject({ width: 60, height: 44 });
  });

  it('scrolls to show the whole outline of the focus, and not only the field', async () => {
    const page = await browser.openPage();
    const region = findExample(page, 'schedule-editor').getByRole('region').first();
    const fields = region.getByRole('textbox');
    await fields.first().focus();

    for (let i = 1; i < (await fields.count()); i++) {
      await page.keyboard.press('Tab');
      const space = await region.evaluate((element) => {
        const limit = element.getBoundingClientRect();
        const field = document.activeElement?.getBoundingClientRect();
        if (!field) throw new Error('No focus');
        return Math.min(field.left - limit.left, limit.right - field.right);
      });
      // The outline has 3 px, 2 px away from the field.
      expect(space).toBeGreaterThanOrEqual(5);
    }
  });
});
