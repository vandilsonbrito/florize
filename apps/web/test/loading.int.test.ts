import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';

describe('Loading', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function countMovements(reducedMotion: 'reduce' | 'no-preference') {
    const page = await browser.openPage({ reducedMotion });
    const example = findExample(page, 'loading');
    expect(await example.getByRole('status').innerText()).toBe('Carregando os arranjos');
    return example.evaluate(
      (element) =>
        element.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running')
          .length,
    );
  }

  it('DSYS-82 stays still when the person asks for less movement', async () => {
    expect(await countMovements('reduce')).toBe(0);
  });

  it('turns the icon for everyone else', async () => {
    expect(await countMovements('no-preference')).toBe(1);
  });
});
