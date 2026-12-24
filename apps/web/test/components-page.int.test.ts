import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { killProcesses } from '../../api/test/processes';
import { COMPONENTS } from '../src/app/componentes/components';
import { COMPONENTS_PAGE, findExample, startBrowser, type TestBrowser } from './browser';
import { startWeb } from './web-server';

const PARTS = [
  'Componentes base',
  'Componentes próprios do Florize',
  'Outros componentes e exemplos em funcionamento',
];

describe('components page', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  it('DSYS-118 works with the api and the database off', async () => {
    const page = await browser.openPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    // Again, now with someone listening to the errors.
    const response = await page.reload({ waitUntil: 'networkidle' });

    expect(response?.status()).toBe(200);
    expect(await page.getByRole('heading', { level: 1 }).allTextContents()).toEqual(PARTS);
    for (const { name, document } of COMPONENTS) {
      const title = findExample(page, name).getByRole('heading', { name: document, exact: true });
      expect(await title.first().isVisible(), name).toBe(true);
    }
    expect(errors).toEqual([]);
  });
});

describe('address of the components page', () => {
  afterEach(killProcesses);

  async function openPage(env: Record<string, string>) {
    const url = await startWeb({ API_URL: 'http://localhost:1', ...env });
    const response = await fetch(`${url}${COMPONENTS_PAGE}`);
    return { status: response.status, html: await response.text(), url };
  }

  it.each([
    ['is absent', {}],
    ['is empty', { COMPONENTS_PAGE: '' }],
    ['is off', { COMPONENTS_PAGE: 'off' }],
    ['is true', { COMPONENTS_PAGE: 'true' }],
  ])('DSYS-141 answers 404, without the content, when the variable %s', async (_, env) => {
    const { status, html, url } = await openPage(env);

    expect(status).toBe(404);
    expect(html).toContain('Página não encontrada');
    // What Next.js sends to the browser when someone comes from another page.
    const data = await fetch(`${url}${COMPONENTS_PAGE}`, { headers: { RSC: '1' } });
    const content = html + (await data.text());
    for (const part of PARTS) expect(content).not.toContain(part);
  });

  it('DSYS-141 answers 200 only when the variable is on', async () => {
    const { status, html } = await openPage({ COMPONENTS_PAGE: 'on' });

    expect(status).toBe(200);
    for (const part of PARTS) expect(html).toContain(part);
  });
});
