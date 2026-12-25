import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ComponentName } from '../src/app/componentes/components';
import type { ExampleKind } from '../src/app/componentes/example';
import { findExample, startBrowser, type TestBrowser } from './browser';

const NARROWEST = 320;
const WIDTHS = [NARROWEST, 375, 768, 1024, 1280];

/** What a person clicks or fills. The input of the photos is hidden, behind its button. */
const CONTROLS = 'a[href], button, input:not([type=file]), select, textarea';

describe('layout of the components page', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it('DSYS-127 shows the focus of every control, with 3 px of the colour of focus', async () => {
    const page = await browser.openPage();
    const expected = await page.evaluate(markTabStops);
    expect(expected.length).toBeGreaterThan(100);

    const visited = [];
    for (let i = 0; i < expected.length; i++) {
      await page.keyboard.press('Tab');
      visited.push(await page.evaluate(readFocus));
    }

    expect(visited).toEqual(expected.map((name) => ({ name, ...VISIBLE_FOCUS })));
  });

  it('DSYS-127 shows the focus in the dialog and in the toast', async () => {
    const page = await browser.openPage();
    const pressAndRead = async (key: string) => {
      await page.keyboard.press(key);
      return page.evaluate(readFocus);
    };

    await findExample(page, 'confirm-dialog')
      .getByRole('button', { name: 'Cancelar pedido' })
      .focus();
    await page.keyboard.press('Enter');
    expect(await pressAndRead('Tab')).toEqual({ name: 'Cancelar e estornar', ...VISIBLE_FOCUS });
    expect(await pressAndRead('Tab')).toEqual({ name: 'Manter pedido', ...VISIBLE_FOCUS });
    await page.keyboard.press('Escape');

    await findExample(page, 'toast').getByRole('button', { name: 'Remover Cravos rosa' }).focus();
    await page.keyboard.press('Enter');
    expect(await pressAndRead('Tab')).toEqual({ name: 'Desfazer', ...VISIBLE_FOCUS });
  });

  it('DSYS-127 shows the focus of what only the arrows reach', async () => {
    const page = await browser.openPage();
    const pressArrow = async () => {
      await page.keyboard.press('ArrowRight');
      return page.evaluate(readFocus);
    };

    await findExample(page, 'tabs').getByRole('tab', { name: 'Dados' }).focus();
    expect(await pressArrow()).toEqual({ name: 'Fotos', ...VISIBLE_FOCUS });
    await findExample(page, 'checkbox').getByRole('radio', { name: 'Outra pessoa' }).focus();
    expect(await pressArrow()).toEqual({ name: '', ...VISIBLE_FOCUS });
  });

  // The engine of Safari does not treat the arrows as a keyboard focus in a group of options.
  it('DSYS-127 shows the focus of the option of a group that was chosen with the mouse', async () => {
    const page = await browser.openPage();

    await findExample(page, 'checkbox').getByRole('radio', { name: 'Eu mesmo' }).click();

    expect(await page.evaluate(readFocus)).toEqual({ name: '', ...VISIBLE_FOCUS });
  });

  it.each([NARROWEST, 1280])(
    'DSYS-128 has touch areas of at least 44 by 44 px in a window of %i px',
    async (width) => {
      const page = await browser.openPage({ width });

      const { count, small } = await page.evaluate(findSmallAreas, CONTROLS);

      expect(count).toBeGreaterThan(100);
      expect(small).toEqual([]);
    },
  );

  it('DSYS-128 has filters with 40 px of height and 8 px between them', async () => {
    const page = await browser.openPage({ width: NARROWEST });
    const filters = findExample(page, 'filter-group').getByRole('button');

    const boxes = await filters.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { left, right, top, bottom, height } = button.getBoundingClientRect();
        return { left, right, top, bottom, height };
      }),
    );

    expect(boxes).toHaveLength(4);
    expect(boxes.map(({ height }) => height)).toEqual([40, 40, 40, 40]);
    boxes.slice(1).forEach((box, index) => {
      const previous = boxes[index];
      if (!previous) throw new Error('No previous filter');
      const isSameLine = box.top === previous.top;
      expect(isSameLine ? box.left - previous.right : box.top - previous.bottom).toBe(8);
    });
  });

  it.each(WIDTHS)(
    'DSYS-129 fits in a window of %i px, without scrolling to the side',
    async (width) => {
      const page = await browser.openPage({ width });

      await openEverything(page);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.evaluate(findOutsideWindow)).toEqual([]);
    },
  );

  it('DSYS-133 shows the whole texts of the examples in the narrowest window', async () => {
    const page = await browser.openPage({ width: NARROWEST });
    await openEverything(page);

    expect(await page.evaluate(findCutTexts)).toEqual([]);
  });

  it.each([
    ['a long text', 'Arranjo de astromélias, zínias e folhas de eucalipto. '.repeat(4).trim()],
    ['an e-mail', 'maria.aparecida.de.souza.nogueira.dos.santos@floricultura-de-exemplo.com.br'],
  ])('DSYS-133 breaks the line of %s and shows all of it', async (_, text) => {
    const page = await browser.openPage({ width: NARROWEST });
    await openEverything(page);

    for (const [name, kind, original] of FREE_TEXTS) {
      const place = findExample(page, name, kind).getByText(original).first();
      await place.evaluate((element, value) => (element.textContent = value), text);
    }

    expect(await page.evaluate(findCutTexts)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(NARROWEST);
  });
});

/** The places where a component shows a text that a person or a screen writes. */
const FREE_TEXTS: [name: ComponentName, kind: ExampleKind, text: string][] = [
  ['tabs', 'extra', 'Histórico'],
  ['alert', 'extra', 'Já pagou?'],
  ['alert', 'extra', 'Se o Pix saiu da sua conta'],
  ['toast', 'extra', 'Cravos rosa fora do carrinho'],
  ['toast', 'extra', 'Desfazer'],
  ['button', 'extra', 'Usar este horário'],
  ['field', 'extra', 'Celular com DDD'],
  ['field', 'extra', 'Só ligamos se houver problema'],
  ['field', 'sheet', 'Falta o final do e-mail'],
  ['cep-field', 'sheet', 'CEP de quem vai receber'],
  ['cep-field', 'sheet', 'Batel, Curitiba'],
  ['loading', 'extra', 'Carregando os arranjos'],
  ['card', 'extra', 'Datas fechadas'],
  ['card', 'extra', 'Dom., 9 de maio'],
  ['order-card', 'extra', 'Cravos rosa'],
  ['order-card', 'extra', 'Pedido 1037'],
  ['product-card', 'extra', 'Zínias do campo'],
  ['photo-upload', 'sheet', 'Enviando tulipas.jpg'],
  ['photo-upload', 'extra', 'tulipas.heic não é JPG nem PNG'],
  ['screen-state', 'extra', 'Seu carrinho está vazio'],
  ['screen-state', 'extra', 'Escolha um arranjo'],
  ['filter-group', 'extra', 'Todos (11)'],
  ['confirm-dialog', 'extra', 'Cancelar o pedido 1042?'],
  ['confirm-dialog', 'extra', 'Vamos solicitar o estorno'],
  ['confirm-dialog', 'extra', 'Cancelar e estornar'],
  ['timeline', 'extra', 'Pagamento confirmado'],
  ['timeline', 'extra', 'qui., 6 de maio'],
  ['time-slot-picker', 'sheet', 'Sexta, 7 de maio'],
  ['checkbox', 'extra', 'Enviar com cartão'],
  ['checkbox', 'extra', 'Quem vai receber?'],
  ['checkbox', 'extra', 'Outra pessoa'],
  ['dashboard-menu', 'extra', 'Produtos'],
  ['dashboard-menu', 'extra', 'Casa Jacinta'],
  ['dashboard-menu', 'extra', 'Marina Lopes'],
  ['payment-deadline', 'sheet', 'Pague até 13h27'],
  ['payment-deadline', 'sheet', 'sex., 7 de maio'],
  ['table', 'extra', 'Arranjo'],
  ['table', 'extra', 'Zínias do campo'],
];

/** The parts that only appear after an action. */
async function openEverything(page: Page) {
  const actions = [
    ['payment-deadline', 'Começar um prazo de 5 segundos'],
    ['toast', 'Remover Cravos rosa'],
    ['confirm-dialog', 'Cancelar pedido'],
  ] as const;
  await page
    .locator('#photo-upload-extra input[type=file]')
    .setInputFiles({ name: 'tulipas.heic', mimeType: '', buffer: Buffer.alloc(1) });
  for (const [name, button] of actions) {
    await findExample(page, name).getByRole('button', { name: button }).press('Enter');
  }
  await page.getByRole('alertdialog').waitFor();
}

const VISIBLE_FOCUS = { outline: 'solid 3px rgb(28, 95, 214)', isCut: false };

// The functions below run in the page, so each one has everything it needs.

/** Gives a name to each place where the Tab key stops, and returns the names in order. */
function markTabStops(): string[] {
  const candidates = document.querySelectorAll<HTMLElement>(
    'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex="0"]',
  );
  const isStop = (element: HTMLElement) =>
    element.checkVisibility() &&
    element.tabIndex === 0 &&
    // In a group, the Tab key stops only at the chosen option. The arrows go to the others.
    !element.matches('[type=radio]:not(:checked)');

  return [...candidates].filter(isStop).map((element, index) => {
    const example = element.closest('section[id]')?.id ?? 'index';
    element.dataset.tabStop = `${index} ${example} ${element.innerText.slice(0, 30)}`;
    return element.dataset.tabStop;
  });
}

/** The control with the focus, or null when the focus is in the page itself. */
function readFocus() {
  const element = document.activeElement;
  if (!(element instanceof HTMLElement) || element === document.body) return null;

  const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(element);
  const space = parseFloat(outlineWidth) + parseFloat(outlineOffset);
  const box = element.getBoundingClientRect();
  let isCut = false;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowX === 'visible') continue;
    const limit = parent.getBoundingClientRect();
    isCut ||= box.left - space < limit.left || box.right + space > limit.right;
    isCut ||= box.top - space < limit.top || box.bottom + space > limit.bottom;
  }
  return {
    name: element.dataset.tabStop ?? element.innerText,
    outline: `${outlineStyle} ${outlineWidth} ${outlineColor}`,
    isCut,
  };
}

/** Every control that is not a filter. The label around a control is part of its area. */
function findSmallAreas(controls: string) {
  const visible = [...document.querySelectorAll<HTMLElement>(controls)].filter(
    (control) => control.checkVisibility() && !control.closest('#filter-group-extra'),
  );
  const small = visible.flatMap((control) => {
    const { width, height } = (control.closest('label') ?? control).getBoundingClientRect();
    const name = `${control.closest('section[id]')?.id}: ${control.innerText || control.ariaLabel}`;
    return width < 44 || height < 44 ? [`${name}, ${width} x ${height}`] : [];
  });
  return { count: visible.length, small };
}

/** What goes past the sides of the window. A table scrolls inside its own region. */
function findOutsideWindow(): string[] {
  return [...document.querySelectorAll('body *')].flatMap((element) => {
    if (element.parentElement?.closest('[role=region]')) return [];
    const { left, right } = element.getBoundingClientRect();
    if (left >= -0.5 && right <= window.innerWidth + 0.5) return [];
    return [`${element.closest('section[id]')?.id}: ${element.tagName} ${element.textContent}`];
  });
}

/**
 * The texts that go out of a box they are in. The letters are a little taller than the line of a
 * title, so only a text that goes well past the top or the bottom counts.
 */
function findCutTexts(): string[] {
  const texts: Node[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode);

  const isCut = (text: Node) => {
    const range = document.createRange();
    range.selectNodeContents(text);
    const { left, right, top, bottom, width } = range.getBoundingClientRect();
    if (width === 0) return false;
    for (let parent = text.parentElement; parent; parent = parent.parentElement) {
      // A table, and a dialog taller than the window, scroll.
      if (parent.matches('dialog, [role=region]')) return false;
      const { display, position } = getComputedStyle(parent);
      if (display === 'inline') continue;
      const box = parent.getBoundingClientRect();
      if (left < box.left - 1 || right > box.right + 1) return true;
      if (top < box.top - 4 || bottom > box.bottom + 4) return true;
      // The toast is over the page, and not inside its example.
      if (position === 'fixed') return false;
    }
    return false;
  };

  return texts
    .filter((text) => !text.parentElement?.closest('option, textarea, script, .visually-hidden'))
    .filter(isCut)
    .map((text) => `${text.parentElement?.closest('section[id]')?.id}: ${text.nodeValue}`);
}
