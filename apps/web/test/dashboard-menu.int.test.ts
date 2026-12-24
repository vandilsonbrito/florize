import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('DashboardMenu', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openMenus(width?: number) {
    const page = await browser.openPage({ width });
    const example = findExample(page, 'dashboard-menu');
    const menus = example.getByRole('complementary');
    return { page, example, owner: menus.first(), employee: menus.last() };
  }

  it('DSYS-126 shows only the items it gets, and marks the current page', async () => {
    const { owner, employee } = await openMenus();

    expect(await owner.getByRole('link').allInnerTexts()).toEqual([
      'Pedidos',
      'Produtos',
      'Agenda',
      'Áreas de entrega',
      'Equipe',
      'Configurações',
    ]);
    expect(await owner.locator('[aria-current="page"]').allInnerTexts()).toEqual(['Pedidos']);
    expect(await employee.getByRole('link').allInnerTexts()).toEqual([
      'Pedidos',
      'Agenda',
      'Produtos',
    ]);
    expect(await employee.locator('[aria-current="page"]').allInnerTexts()).toEqual(['Agenda']);
  });

  it('DSYS-139 shows the store, the person and the button "Sair"', async () => {
    const { owner } = await openMenus();

    expect(await owner.getByText('Casa Jacinta', { exact: true }).isVisible()).toBe(true);
    expect(await owner.getByText('Marina Lopes, dona ou dono').isVisible()).toBe(true);
    expect(await owner.getByRole('button', { name: 'Sair', exact: true }).isVisible()).toBe(true);
  });

  it('DSYS-140 tells the screen that someone wants to leave', async () => {
    const { page, example, owner } = await openMenus();
    const readStatus = () => example.getByRole('status').innerText();
    expect(await readStatus()).toBe('Sair acionado 0 vezes');

    await owner.getByRole('button', { name: 'Sair' }).click();
    await expect.poll(readStatus).toBe('Sair acionado 1 vez');

    await page.keyboard.press('Enter');
    await expect.poll(readStatus).toBe('Sair acionado 2 vezes');
  });

  it('is beside the content, and moves to the top in two columns on a phone', async () => {
    const readBoxes = async (width: number) => {
      const { example, owner } = await openMenus(width);
      const menu = await owner.boundingBox();
      const content = await example.getByText('Conteúdo da página').boundingBox();
      const items = await owner
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().x));
      if (!menu || !content) throw new Error('The example is not in the page');
      return { menu, content, columns: new Set(items).size };
    };

    const wide = await readBoxes(1280);
    expect(wide.content.x).toBeCloseTo(wide.menu.x + wide.menu.width);
    expect(wide.columns).toBe(1);

    const phone = await readBoxes(390);
    expect(phone.content.y).toBeCloseTo(phone.menu.y + phone.menu.height);
    expect(phone.columns).toBe(2);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const { owner } = await openMenus(320);

    const { right, isCut } = await owner.evaluate((element) => {
      for (const text of element.querySelectorAll('a span, strong')) {
        text.textContent = 'a'.repeat(100);
      }
      return {
        right: element.getBoundingClientRect().right,
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
