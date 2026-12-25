import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

const WIDE = 1280;
const NARROW = 320;

/** Levels A and AA of WCAG 2.0, 2.1 and 2.2. */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

/**
 * What axe leaves for a person to decide, already decided. Anything else fails the test.
 * - A switch shows "Ligado" or "Desligado", which is not in its name. It is its value, and screen
 *   readers get it from `aria-checked`. The name of a switch must not change with the value.
 * - In a narrow window, axe cannot see the colours of the cells that wait for the table to scroll.
 *   They are the same ones of the wide window, where axe has to decide every cell.
 */
const SWITCH = { rule: 'label-content-name-mismatch', elements: '[role=switch]' };
const CELL_TO_SCROLL = { rule: 'color-contrast', elements: '[role=region] :is(th, td)' };
const DECIDED = { [WIDE]: [SWITCH], [NARROW]: [SWITCH, CELL_TO_SCROLL] };

async function showNothingElse() {}

async function openToast(page: Page) {
  await findExample(page, 'toast')
    .getByRole('button', { name: 'Remover Cravos rosa' })
    .press('Enter');
  await findExample(page, 'toast').getByRole('button', { name: 'Desfazer' }).waitFor();
}

async function openDialog(page: Page) {
  await findExample(page, 'confirm-dialog')
    .getByRole('button', { name: 'Cancelar pedido' })
    .press('Enter');
  await page.getByRole('alertdialog').waitFor();
}

async function showErrors(page: Page) {
  await page
    .locator('#photo-upload-extra input[type=file]')
    .setInputFiles({ name: 'tulipas.heic', mimeType: '', buffer: Buffer.alloc(1) });
  await findExample(page, 'cep-field').getByRole('textbox').fill('81900000');
  await findExample(page, 'schedule-editor')
    .getByRole('textbox', { name: 'sexta, 10h às 12h' })
    .last()
    .fill('1');
  await page.keyboard.press('Tab');
  await page.getByText('1 vagas para 7 reservados').waitFor();
}

describe('accessibility of the components page', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  const states = [
    ['as it opens', showNothingElse],
    ['with the toast open', openToast],
    ['with the dialog open', openDialog],
    ['with errors', showErrors],
  ] as const;

  describe.each([WIDE, NARROW] as const)('in a window of %i px', (width) => {
    it.each(states)('DSYS-15 has no violation %s', async (_, prepare) => {
      const page = await browser.openPage({ width });
      await prepare(page);

      const { violations, undecided } = await analyze(page);

      expect(violations).toEqual([]);
      const isDecided = await page.evaluate(matchElements, { undecided, decided: DECIDED[width] });
      expect(undecided.filter((_item, index) => !isDecided[index])).toEqual([]);
    });
  });

  it('DSYS-15 finds a planted defect, and also one that only WCAG 2.2 covers', async () => {
    const page = await browser.openPage();
    await page.addStyleTag({
      content: `
        #alert-extra strong { color: #dddddd; }
        #pagination-extra button { width: 16px; height: 16px; margin: -3px; }
      `,
    });

    const { violations } = await analyze(page);

    const rules = new Set(violations.map(({ rule }) => rule));
    expect([...rules].sort()).toEqual(['color-contrast', 'target-size']);
  });
});

interface Finding {
  rule: string;
  element: string;
}

async function analyze(page: Page) {
  const { violations, incomplete } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const toFindings = (results: typeof violations): Finding[] =>
    results.flatMap(({ id, nodes }) =>
      nodes.map(({ target }) => ({ rule: id, element: target.join(' ') })),
    );
  return { violations: toFindings(violations), undecided: toFindings(incomplete) };
}

/** Runs in the page. For each finding, whether someone already decided about its element. */
function matchElements(findings: {
  undecided: Finding[];
  decided: { rule: string; elements: string }[];
}): boolean[] {
  return findings.undecided.map(({ rule, element }) =>
    findings.decided.some(
      (item) => item.rule === rule && document.querySelector(element)?.matches(item.elements),
    ),
  );
}
