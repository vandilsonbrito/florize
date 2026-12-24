import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';

// The last one is the answer to an address that does not exist.
const PAGES = ['/', '/nao-existe'];

describe('every page', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it.each(PAGES)('DSYS-58 declares Brazilian Portuguese as its language: %s', async (path) => {
    const page = await browser.openPage({ path });

    expect(await page.locator('html').getAttribute('lang')).toBe('pt-BR');
  });
});
