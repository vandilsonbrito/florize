import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('FilterGroup', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it('DSYS-125 marks only the chosen filter and tells the screen', async () => {
    const page = await browser.openPage();
    const example = findExample(page, 'filter-group');
    const group = example.getByRole('group', { name: 'Filtrar por situação' });
    const readPressed = () => group.getByRole('button', { pressed: true }).allInnerTexts();
    expect(await group.getByRole('button').allInnerTexts()).toEqual([
      'Todos (11)',
      'Para preparar (6)',
      'Em preparo (1)',
      'Prontos (1)',
    ]);
    expect(await readPressed()).toEqual(['Todos (11)']);

    await group.getByRole('button', { name: 'Em preparo (1)' }).click();

    await expect.poll(readPressed).toEqual(['Em preparo (1)']);
    expect(await group.getByRole('button', { pressed: false }).count()).toBe(3);
    expect(await example.getByRole('status').innerText()).toBe('Filtro escolhido: Em preparo');

    // Again, now with the keyboard.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    await expect.poll(readPressed).toEqual(['Prontos (1)']);
    expect(await example.getByRole('status').innerText()).toBe('Filtro escolhido: Prontos');
  });

  it('has 40 px of height and 8 px between the filters', async () => {
    const page = await browser.openPage();
    const [first, second] = await findExample(page, 'filter-group').getByRole('button').all();

    const [left, right] = [await first?.boundingBox(), await second?.boundingBox()];

    expect(left?.height).toBe(40);
    expect((right?.x ?? 0) - (left?.x ?? 0) - (left?.width ?? 0)).toBeCloseTo(8, 1);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });
    const filter = findExample(page, 'filter-group').getByRole('button').first();

    const { right, isCut } = await filter.evaluate((element) => {
      element.textContent = 'a'.repeat(100);
      return {
        right: element.getBoundingClientRect().right,
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
