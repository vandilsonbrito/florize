import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Locator } from 'playwright';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { killProcesses } from '../../api/test/processes';
import { COMPONENTS } from '../src/app/componentes/components';
import { COMPONENTS_PAGE, findExample, startBrowser, type TestBrowser } from './browser';
import { startWeb } from './web-server';

const DOCUMENTS = fileURLToPath(
  new URL('../../../docs/design/design-system/componentes/', import.meta.url),
);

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

  it('DSYS-115 lists the 28 components of the documents, and each name leads to its example', async () => {
    const documents = readdirSync(DOCUMENTS).filter((file) => file.endsWith('.md'));
    const names = documents.map((file) => file.replace('.md', '')).sort();
    expect(names).toHaveLength(28);
    const page = await browser.openPage();
    const links = page
      .getByRole('navigation', { name: 'Índice dos componentes' })
      .getByRole('link');

    expect((await links.locator('strong').allTextContents()).sort()).toEqual(names);

    for (const link of await links.all()) {
      const name = await link.locator('strong').innerText();
      await link.click();
      const title = page.locator(':target').getByRole('heading', { level: 2 }).first();
      expect(await title.innerText()).toBe(name);
      await expect.poll(() => isInWindow(title), { message: name }).toBe(true);
    }
  });

  it('DSYS-116 shows in the third part the components that no capture has', async () => {
    const page = await browser.openPage();
    const part = page.getByRole('heading', { level: 1, name: PARTS[2] }).locator('..');
    const examples: Record<string, (example: Locator) => Locator> = {
      Logo: (example) => example.getByRole('img', { name: 'Símbolo do Florize' }),
      Cartao: (example) => example.getByRole('heading', { name: 'Destinatário' }),
      BotaoDeIcone: (example) => example.getByRole('button', { name: 'Remover Cravos rosa' }),
      EditorDaAgenda: (example) => example.getByRole('region', { name: 'Vagas em 7 de maio' }),
      EstadoDeTela: (example) => example.getByText('Seu carrinho está vazio'),
      Etapas: (example) => example.getByRole('img', { name: 'Etapa 2 de 3' }),
      Filtros: (example) => example.getByRole('group', { name: 'Filtrar por situação' }),
      MenuDoPainel: (example) => example.getByRole('navigation', { name: 'Painel' }).first(),
    };

    for (const [name, findContent] of Object.entries(examples)) {
      const title = part.getByRole('heading', { level: 2, name, exact: true });
      expect(await title.isVisible(), name).toBe(true);
      expect(await findContent(title.locator('..')).isVisible(), name).toBe(true);
    }
  });

  it('DSYS-117 opens the dialog and the toast of the third part', async () => {
    const page = await browser.openPage();
    const dialog = page.getByRole('alertdialog', { name: 'Cancelar o pedido 1042?' });
    const toast = findExample(page, 'toast').getByRole('status');
    expect(await dialog.isVisible()).toBe(false);
    expect(await toast.innerText()).toBe('');

    await findExample(page, 'confirm-dialog')
      .getByRole('button', { name: 'Cancelar pedido' })
      .click();
    await expect.poll(() => dialog.isVisible()).toBe(true);
    await dialog.getByRole('button', { name: 'Manter pedido' }).click();
    await expect.poll(() => dialog.isVisible()).toBe(false);

    await findExample(page, 'toast')
      .getByRole('button', { name: 'Marcar pedido 1036 como pronto' })
      .click();
    await expect.poll(() => toast.innerText()).toBe('Pedido 1036 marcado como pronto');
    expect(await toast.isVisible()).toBe(true);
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

function isInWindow(element: Locator): Promise<boolean> {
  return element.evaluate((node) => {
    const { top, bottom } = node.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight;
  });
}
