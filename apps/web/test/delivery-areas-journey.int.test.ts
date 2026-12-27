import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { startProcess } from '../../api/test/processes';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const SLUG = 'casa-jacinta';
const ADDRESS = 'Rua das Camélias, 210';
const SERVED = '80420500';
const NOT_SERVED = '81900000';
const BATEL = 'Atendemos: área Batel, com taxa de R$\u00a018,00.';
const WITH_PICKUP = 'Não atendemos esta região. O cliente verá a opção de retirar na loja.';
const WITHOUT_PICKUP = 'Não atendemos esta região.';

describe('the journey of the delivery areas, with the real api and database', () => {
  let database: TestDatabase;
  let browser: TestBrowser;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const api = startProcess('dist/main.js', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: 'test-only-fake-link-token-secret',
      PAYMENT_PROVIDER: 'simulated',
      S3_BUCKET: 'test-only-bucket',
      S3_REGION: 'us-east-1',
      WEB_ORIGIN: browser.url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
  });

  afterAll(async () => {
    // It also ends the api.
    await browser?.stop();
    await database?.stop();
  });

  const findMain = (page: Page) => page.getByRole('main');
  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findSwitch = (page: Page, name: string) =>
    findMain(page).getByRole('switch', { name, exact: true });
  const findAlert = (page: Page) => findMain(page).getByRole('alert');
  const findCard = (page: Page, title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title }) });
  const findResult = (page: Page) =>
    findCard(page, 'Testar um CEP').locator('[aria-live="polite"]');

  async function openFromMenu(page: Page, name: string): Promise<void> {
    await page.getByRole('link', { name, exact: true }).click();
    await page.getByRole('heading', { level: 1, name }).waitFor();
    await page.waitForLoadState('networkidle');
  }

  async function signUp(): Promise<Page> {
    const page = await browser.openPage({ path: '/cadastro' });
    page.setDefaultTimeout(10_000);
    await waitForForm(page);
    await findField(page, 'Nome da loja').fill('Casa Jacinta');
    await findField(page, 'Endereço da loja online').fill(SLUG);
    await findField(page, 'Seu nome').fill('Marina Lopes');
    await findField(page, 'E-mail').fill('marina@exemplo.com');
    await findField(page, 'Senha').fill('uma senha de teste');
    await findButton(page, 'Criar loja').click();
    await page.waitForURL('**/painel/agenda');
    return page;
  }

  async function fillArea(page: Page, name: string, start: string, end: string): Promise<void> {
    await page.getByRole('link', { name: 'Nova área' }).click();
    await page.getByRole('heading', { name: 'Nova área' }).waitFor();
    await waitForForm(page);
    await findField(page, 'Nome da área').fill(name);
    await findField(page, 'CEP inicial').fill(start);
    await findField(page, 'CEP final').fill(end);
    await findField(page, 'Taxa').fill('18,00');
    await findField(page, 'Taxa').blur();
    await findButton(page, 'Salvar área').click();
  }

  /** Types the CEP again, so that the panel asks the api again. */
  async function testCep(page: Page, cep: string, expected: string): Promise<void> {
    const field = findCard(page, 'Testar um CEP').getByRole('textbox', { name: 'CEP' });
    await field.fill('');
    await field.fill(cep);
    await expect.poll(async () => (await findResult(page).innerText()).trim()).toBe(expected);
  }

  async function turn(page: Page, name: string): Promise<number> {
    const answered = page.waitForResponse((response) => response.request().method() === 'PUT');
    await findSwitch(page, name).click();
    return (await answered).status();
  }

  const isOn = async (page: Page, name: string) =>
    (await findSwitch(page, name).getAttribute('aria-checked')) === 'true';

  /** The same rule, as the store page asks for it, with no one signed in. */
  const lookUp = async (cep: string): Promise<unknown> =>
    (await fetch(`${browser.url}/api/v1/stores/${SLUG}/delivery?cep=${cep}`)).json();

  async function saveSettings(page: Page, label: string, value: string): Promise<void> {
    await openFromMenu(page, 'Configurações');
    await waitForForm(page);
    await findField(page, label).fill(value);
    await findButton(page, 'Salvar alterações').click();
    await page.getByText('Alterações salvas.').waitFor();
  }

  /** The footer of the store page, as a customer sees it. */
  async function readFooter(): Promise<string> {
    const page = await browser.openPage({ path: `/loja/${SLUG}` });
    const text = await page.getByRole('contentinfo').innerText();
    await page.context().close();
    return text;
  }

  it('AREA-04 AREA-20 AREA-29 AREA-59 AREA-73 registers, tests, turns off and publishes with delivery only', async () => {
    const page = await signUp();
    await openFromMenu(page, 'Áreas de entrega');
    await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).waitFor();
    // The pickup is on from the start, and does not count without an address.
    await findMain(page).getByText('Sem endereço de retirada').waitFor();
    expect(await isOn(page, 'Retirada na loja')).toBe(true);
    await testCep(page, SERVED, WITHOUT_PICKUP);

    await fillArea(page, 'Batel', '80420000', '80440999');
    await findSwitch(page, 'Entrega em Batel').waitFor();
    await testCep(page, SERVED, BATEL);

    await fillArea(page, 'Centro', '80430000', '80450999');
    await findAlert(page)
      .filter({ hasText: 'A faixa cruza com a da área Batel, de 80420-000 a 80440-999.' })
      .waitFor();
    await findButton(page, 'Cancelar').click();
    await findSwitch(page, 'Entrega em Batel').waitFor();
    // A pickup that is on asks for an address to publish, so this store turns it off.
    expect(await turn(page, 'Retirada na loja')).toBe(204);

    await saveSettings(page, 'Telefone', '(41) 90000-0210');
    await findButton(page, 'Publicar loja').click();
    await findCard(page, 'Publicação').getByText('Loja publicada', { exact: true }).waitFor();
    expect(await lookUp(SERVED)).toEqual({
      isServed: true,
      areaName: 'Batel',
      feeCents: 1800,
      isPickupOffered: false,
    });
    expect(await readFooter()).not.toContain(ADDRESS);

    // The only way to receive stays on.
    await openFromMenu(page, 'Áreas de entrega');
    await findSwitch(page, 'Entrega em Batel').waitFor();
    expect(await turn(page, 'Entrega em Batel')).toBe(409);
    await findAlert(page).filter({ hasText: 'Ligue a retirada ou outra área' }).waitFor();
    expect(await isOn(page, 'Entrega em Batel')).toBe(true);

    await saveSettings(page, 'Endereço para retirada', ADDRESS);
    // The address alone does not show: the pickup is off.
    expect(await readFooter()).not.toContain(ADDRESS);
    await openFromMenu(page, 'Áreas de entrega');
    await findMain(page).getByText(ADDRESS).waitFor();
    expect(await turn(page, 'Retirada na loja')).toBe(204);
    expect(await readFooter()).toContain(ADDRESS);
    await testCep(page, NOT_SERVED, WITH_PICKUP);

    expect(await turn(page, 'Retirada na loja')).toBe(204);
    await testCep(page, NOT_SERVED, WITHOUT_PICKUP);
    expect(await lookUp(NOT_SERVED)).toEqual({ isServed: false, isPickupOffered: false });
    expect(await readFooter()).not.toContain(ADDRESS);

    expect(await turn(page, 'Retirada na loja')).toBe(204);
    expect(await turn(page, 'Entrega em Batel')).toBe(204);
    await testCep(page, SERVED, WITH_PICKUP);
    expect(await lookUp(SERVED)).toEqual({ isServed: false, isPickupOffered: true });
    expect(await readFooter()).toContain(ADDRESS);
  });
});
