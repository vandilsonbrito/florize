import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('OrderCard', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** The example gives back to the card the status that it asks for. */
  async function openCard(title: string) {
    const page = await browser.openPage();
    const card = findExample(page, 'order-card').getByRole('article').filter({ hasText: title });
    const advance = async (action: string, status: string) => {
      await card.getByRole('button', { name: action, exact: true }).click();
      await card.getByText(status, { exact: true }).waitFor();
    };
    return { card, advance };
  }

  it('DSYS-102 DSYS-103 DSYS-104 DSYS-105 asks for each step of a delivery', async () => {
    const { card, advance } = await openCard('Cravos rosa');

    await advance('Iniciar preparo', 'Em preparo');
    await advance('Marcar pronto', 'Pronto');
    await advance('Marcar saída', 'Saiu para entrega');
    await advance('Concluir', 'Concluído');

    expect(await card.getByRole('button').count()).toBe(0);
  });

  it('DSYS-105 completes a pickup that is ready, without the step of the delivery', async () => {
    const { card, advance } = await openCard('Zínias do campo');

    await advance('Iniciar preparo', 'Em preparo');
    await advance('Marcar pronto', 'Pronto');
    await advance('Concluir', 'Concluído');

    expect(await card.getByRole('button').count()).toBe(0);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });
    const card = findExample(page, 'order-card').getByRole('article').first();

    const { right, isCut } = await card.evaluate((element) => {
      const title = element.querySelector('strong');
      if (title) title.textContent = 'a'.repeat(100);
      return {
        right: element.getBoundingClientRect().right,
        isCut: element.scrollWidth > element.clientWidth,
      };
    });

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });
});
