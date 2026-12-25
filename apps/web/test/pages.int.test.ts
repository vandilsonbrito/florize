import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COMPONENTS_PAGE, startBrowser, type TestBrowser } from './browser';

// The last one is the answer to an address that does not exist.
const PAGES = ['/entrar', COMPONENTS_PAGE, '/nao-existe'];

describe('every page', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  /** The fonts that the browser really used, which may differ from the ones the CSS asks for. */
  async function readUsedFonts(page: Page, selector: string) {
    const devTools = await page.context().newCDPSession(page);
    const { root } = await devTools.send('DOM.getDocument');
    const { nodeId } = await devTools.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    await devTools.send('CSS.enable');
    const { fonts } = await devTools.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts.map(({ familyName, isCustomFont }) => ({ familyName, isCustomFont }));
  }

  it.each(PAGES)('DSYS-52 uses rosa-antigo as the highlight colour: %s', async (path) => {
    const page = await browser.openPage({ path });

    const [highlight, oldRose] = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return [style.getPropertyValue('--destaque'), style.getPropertyValue('--rosa-antigo')];
    });
    // The build writes the colours in lower case.
    expect(highlight).toBe('#b5486f');
    expect(highlight).toBe(oldRose);
  });

  it.each(PAGES)('DSYS-53 serves DM Sans by itself, without another address: %s', async (path) => {
    const page = await browser.openPage({ path });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.reload({ waitUntil: 'networkidle' });

    const font = requests.find((url) => url.endsWith('.woff2')) ?? 'the page asked for no font';
    const served = await (await page.request.get(font)).body();
    const original = new URL('../src/styles/fonts/DMSans-Variable.woff2', import.meta.url);
    expect(served.equals(await readFile(original))).toBe(true);
    expect(requests.filter((url) => !url.startsWith(`${browser.url}/`))).toEqual([]);
    expect(await readUsedFonts(page, 'h1')).toEqual([
      { familyName: expect.stringMatching(/^DM Sans/), isCustomFont: true },
    ]);
  });

  it('DSYS-54 shows the text with the next font of font-sans when DM Sans does not load', async () => {
    const page = await browser.openPage({ path: '/entrar', block: '**/*.woff2' });
    await page.evaluate(() => {
      const sample = document.createElement('p');
      sample.id = 'fallback';
      sample.textContent = 'Florize';
      const family = getComputedStyle(document.body).getPropertyValue('--font-sans');
      sample.style.fontFamily = family.replace('"DM Sans",', '');
      document.body.append(sample);
    });

    const family = await page.locator('h1').evaluate((title) => getComputedStyle(title).fontFamily);
    expect(family).toBe('"DM Sans", "Segoe UI", system-ui, sans-serif');
    const used = await readUsedFonts(page, 'h1');
    expect(used).toHaveLength(1);
    expect(used[0]?.isCustomFont).toBe(false);
    expect(used).toEqual(await readUsedFonts(page, '#fallback'));
    expect(await page.getByRole('heading', { name: 'Entrar no painel' }).isVisible()).toBe(true);
  });

  it.each(PAGES)('DSYS-56 shows florize-icone in the browser tab: %s', async (path) => {
    const page = await browser.openPage({ path });
    const icons = page.locator('link[rel="icon"]');

    expect(await icons.count()).toBe(1);
    const icon = await page.request.get(`${browser.url}${await icons.getAttribute('href')}`);
    expect(icon.headers()['content-type']).toBe('image/svg+xml');
    const original = new URL('../../../docs/design/logo/florize-icone.svg', import.meta.url);
    expect((await icon.body()).equals(await readFile(original))).toBe(true);
  });

  it.each(PAGES)(
    'DSYS-57 keeps the light theme when the system asks for dark: %s',
    async (path) => {
      const page = await browser.openPage({ path, colorScheme: 'dark' });

      const colours = await page.evaluate(() => {
        // The browser paints this one by itself, so it shows the theme that the page allows.
        const field = document.body.appendChild(document.createElement('input'));
        const body = getComputedStyle(document.body);
        return [body.backgroundColor, body.color, getComputedStyle(field).backgroundColor];
      });
      expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(
        true,
      );
      expect(colours).toEqual(['rgb(255, 255, 255)', 'rgb(22, 21, 26)', 'rgb(255, 255, 255)']);
    },
  );

  it.each(PAGES)('DSYS-58 declares Brazilian Portuguese as its language: %s', async (path) => {
    const page = await browser.openPage({ path });

    expect(await page.locator('html').getAttribute('lang')).toBe('pt-BR');
  });
});
