import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('ProductCard', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it.each([
    ['the photo', 0.5, 0.3],
    ['the space between the photo and the name', 0.5, 0.835],
    ['the name', 0.1, 0.9],
    ['the space beside the price', 0.95, 0.97],
  ])('DSYS-114 opens the product with a click on %s', async (_, x, y) => {
    const page = await browser.openPage();
    const card = findExample(page, 'product-card').getByRole('link', { name: 'Zínias do campo' });
    const { width, height } = (await card.boundingBox()) ?? { width: 0, height: 0 };

    await card.click({ position: { x: width * x, y: height * y } });

    await expect.poll(() => new URL(page.url()).hash).toBe('#zinias-do-campo');
  });

  it('shows the photo in 4 by 5, whatever its size', async () => {
    const page = await browser.openPage();
    const photos = findExample(page, 'product-card').getByRole('presentation');

    const ratios = await photos.evaluateAll((images) =>
      images.map((image) => image.clientWidth / image.clientHeight),
    );

    expect(ratios).toHaveLength(3);
    for (const ratio of ratios) expect(ratio).toBeCloseTo(4 / 5, 1);
  });
});
