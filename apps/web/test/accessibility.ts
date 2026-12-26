import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from 'playwright';
import { expect } from 'vitest';
import { isFocused } from './forms';

// Next.js sends the title apart from the page, so for an instant a new page may have none. It is
// waited for, instead of being looked for by axe at any moment.
const WAITED_FOR = 'document-title';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Neither the page nor an open dialog scrolls to the side, and axe finds nothing. */
export async function expectUsable(page: Page, state: string): Promise<void> {
  await page.waitForFunction(() => document.title !== '');
  const wider = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open]')]
      .filter((element) => element.scrollWidth > element.clientWidth)
      .map((element) => element.tagName),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG)
    .disableRules(WAITED_FOR)
    .analyze();
  const found = violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]);
  expect({ state, wider, found }).toEqual({ state, wider: [], found: [] });
}

const hasVisibleFocus = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement!;
    // On the icon of a date or time field, which the page cannot reach, the browser draws the
    // mark by itself and the field stops matching `:focus-visible`.
    if (focused.matches('input:is([type=date], [type=time]):not(:focus-visible)')) return true;
    const { outlineStyle, outlineWidth } = getComputedStyle(focused);
    return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2;
  });

/** Goes with Tab, forward unless `Shift+Tab` is given, until the control, always with a mark. */
export async function tabTo(
  page: Page,
  control: Locator,
  limit = 30,
  key: 'Tab' | 'Shift+Tab' = 'Tab',
): Promise<void> {
  for (let stops = 0; stops < limit; stops += 1) {
    await page.keyboard.press(key);
    // Past the last control, the focus leaves the page for one stop.
    if (await page.evaluate(() => document.activeElement === document.body)) continue;
    expect(await hasVisibleFocus(page)).toBe(true);
    if (await isFocused(control)) return;
  }
  throw new Error(`Tab never got to ${control.toString()}`);
}

export async function press(page: Page, control: Locator): Promise<void> {
  await tabTo(page, control);
  await page.keyboard.press('Enter');
}

export async function expectFocusOn(page: Page, control: Locator): Promise<void> {
  expect(await isFocused(control)).toBe(true);
  expect(await hasVisibleFocus(page)).toBe(true);
}
