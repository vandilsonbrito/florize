import type { Locator } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

/** Each step with its first line, and whether the outline of the mark is dashed. */
function readSteps(timeline: Locator) {
  return timeline.getByRole('listitem').evaluateAll((steps) =>
    steps.map((step) => {
      const mark = step.querySelector('svg')?.parentElement;
      return {
        label: step.querySelector('strong')?.textContent,
        current: step.getAttribute('aria-current'),
        isDashed: mark ? getComputedStyle(mark).borderTopStyle === 'dashed' : null,
      };
    }),
  );
}

const DONE = { current: null, isDashed: false };
const CURRENT = { current: 'step', isDashed: false };
const UPCOMING = { current: null, isDashed: true };

describe('Timeline', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it('DSYS-112 marks the current step, and the ones to come with a dashed outline', async () => {
    const page = await browser.openPage();
    const delivery = findExample(page, 'timeline').getByRole('list').first();

    expect(await readSteps(delivery)).toEqual([
      { label: 'Pagamento confirmado', ...DONE },
      { label: 'Em preparo', ...CURRENT },
      { label: 'Pronto', ...UPCOMING },
      { label: 'Saiu para entrega', ...UPCOMING },
      { label: 'Entregue', ...UPCOMING },
    ]);
  });

  it('DSYS-113 shows a pickup without "Saiu para entrega"', async () => {
    const page = await browser.openPage();
    const pickup = findExample(page, 'timeline').getByRole('list').last();

    expect(await readSteps(pickup)).toEqual([
      { label: 'Pagamento confirmado', ...DONE },
      { label: 'Em preparo', ...DONE },
      { label: 'Pronto para retirar', ...CURRENT },
      { label: 'Retirado', ...UPCOMING },
    ]);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });
    const step = findExample(page, 'timeline').getByRole('listitem').first();

    const { right, isCut } = await step.evaluate((element) => {
      const label = element.querySelector('strong');
      if (label) label.textContent = 'a'.repeat(100);
      return {
        right: element.getBoundingClientRect().right,
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
