import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { startProcess } from '../../api/test/processes';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const PATH = '/painel/configuracoes';
const PASSWORD = 'uma senha de teste';
const PHONE = '(41) 90000-0210';
const ADDRESS = 'Rua das Camélias, 210';

interface Owner {
  name: string;
  email: string;
  store: string;
  slug: string;
}

describe('the store settings, with the real api and database', () => {
  let database: TestDatabase;
  let browser: TestBrowser;
  let pages: Page[] = [];
  let people = 0;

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

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    // It also ends the api.
    await browser?.stop();
    await database?.stop();
  });

  function newOwner(): Owner {
    people += 1;
    return {
      name: `Marina ${people}`,
      email: `marina-${people}@exemplo.com`,
      store: `Casa Jacinta ${people}`,
      slug: `casa-jacinta-${people}`,
    };
  }

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const readField = (page: Page, label: string) => findField(page, label).inputValue();
  const findCard = (page: Page) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: 'Publicação' }) });

  /** What a customer gets when opening the address of the store. */
  const readStorefront = async (slug: string) => {
    const response = await fetch(`${browser.url}/api/v1/stores/${slug}`);
    return { status: response.status, body: (await response.json()) as unknown };
  };

  async function open(path: string): Promise<Page> {
    const page = await browser.openPage({ path });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  /** A store that was just created, with its owner signed in. */
  async function signUp(owner: Owner): Promise<Page> {
    const page = await open('/cadastro');
    await waitForForm(page);
    await findField(page, 'Nome da loja').fill(owner.store);
    await findField(page, 'Endereço da loja online').fill(owner.slug);
    await findField(page, 'Seu nome').fill(owner.name);
    await findField(page, 'E-mail').fill(owner.email);
    await findField(page, 'Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Criar loja' }).click();
    await page.waitForURL('**/painel/agenda');
    return page;
  }

  async function openSettings(page: Page): Promise<void> {
    await page.getByRole('link', { name: 'Configurações' }).click();
    await waitForForm(page);
  }

  async function newStore() {
    const owner = newOwner();
    const page = await signUp(owner);
    await openSettings(page);
    return { owner, page };
  }

  async function save(page: Page, confirm?: 'Trocar endereço'): Promise<void> {
    const answered = page.waitForResponse(
      (response) => response.request().method() === 'PUT' && response.url().endsWith('/settings'),
    );
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    if (confirm) await page.getByRole('button', { name: confirm }).click();
    expect((await answered).status()).toBe(200);
    await page.getByText('Alterações salvas.').waitFor();
  }

  async function fillContact(page: Page): Promise<void> {
    await findField(page, 'Telefone').fill(PHONE);
    await findField(page, 'Endereço para retirada').fill(ADDRESS);
  }

  async function publish(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Publicar loja' }).click();
    await findCard(page).getByText('Loja publicada', { exact: true }).waitFor();
  }

  async function newPublishedStore() {
    const store = await newStore();
    await fillContact(store.page);
    await save(store.page);
    await publish(store.page);
    return store;
  }

  /** A call to the api from the page, with its cookie and its origin. */
  const callApi = (page: Page, method: string, path: string, values?: object) =>
    page.evaluate(
      async ([method, path, body]) => {
        const response = await fetch(path!, {
          method: method!,
          ...(body && { headers: { 'Content-Type': 'application/json' }, body }),
        });
        return response.status;
      },
      [method, path, values && JSON.stringify(values)] as const,
    );

  const settingsOf = (owner: Owner) => ({
    name: owner.store,
    slug: owner.slug,
    phone: PHONE,
    pickupAddress: ADDRESS,
    timezone: 'America/Sao_Paulo',
    maxAdvanceDays: 30,
  });

  it('a new store gets published using only the dashboard', async () => {
    const { owner, page } = await newStore();
    expect((await readStorefront(owner.slug)).status).toBe(404);

    await page.getByRole('button', { name: 'Publicar loja' }).click();

    const missing = findCard(page).getByRole('alert').getByRole('listitem');
    await missing.first().waitFor();
    expect(await missing.allInnerTexts()).toEqual([
      'Informe e salve um telefone para publicar.',
      'Informe e salve um endereço para retirada antes de publicar.',
    ]);

    await fillContact(page);
    await save(page);
    await publish(page);

    const profile = {
      id: expect.any(String),
      name: owner.store,
      phone: '41900000210',
      pickupAddress: ADDRESS,
      isDeliveryOffered: false,
      logoUrl: null,
      brandColor: 'rose',
      isPaymentSimulated: true,
    };
    expect(await readStorefront(owner.slug)).toEqual({ status: 200, body: profile });
  });

  it('CONF-03 keeps the saved values after the page is loaded again', async () => {
    const { owner, page } = await newStore();
    await fillContact(page);
    await findField(page, 'Fuso horário').selectOption('America/Manaus');
    await findField(page, 'Limite de dias futuros').fill('45');
    await save(page);

    await page.reload();
    await waitForForm(page);

    const labels = [
      'Nome da loja',
      'Endereço da loja online',
      'Telefone',
      'Endereço para retirada',
      'Fuso horário',
      'Limite de dias futuros',
    ];
    expect(await Promise.all(labels.map((label) => readField(page, label)))).toEqual([
      owner.store,
      owner.slug,
      PHONE,
      ADDRESS,
      'America/Manaus',
      '45',
    ]);
  });

  it('CONF-43 finds the store only by the new address', async () => {
    const { owner, page } = await newPublishedStore();
    const slug = `${owner.slug}-flores`;

    await findField(page, 'Endereço da loja online').fill(slug);
    await save(page, 'Trocar endereço');

    expect((await readStorefront(slug)).status).toBe(200);
    expect((await readStorefront(owner.slug)).status).toBe(404);
  });

  it('CONF-31 answers 404 right after unpublishing from the screen', async () => {
    const { owner, page } = await newPublishedStore();
    expect((await readStorefront(owner.slug)).status).toBe(200);

    await page.getByRole('button', { name: 'Despublicar loja' }).click();
    await findCard(page).getByText('Loja não publicada').waitFor();

    expect((await readStorefront(owner.slug)).status).toBe(404);
  });

  it('CONF-24 shows the store as published after going back to the page', async () => {
    const { page } = await newPublishedStore();

    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.waitForURL('**/painel/pedidos');
    await page.goBack();
    await waitForForm(page);
    await page.waitForLoadState('networkidle');

    await findCard(page).getByText('Loja publicada', { exact: true }).waitFor({ timeout: 5_000 });
  });

  it('CONF-11 shows the new name in the menu', async () => {
    const { page } = await newStore();

    await findField(page, 'Nome da loja').fill('Flores Jacinta');
    await save(page);

    await page.getByRole('complementary').getByText('Flores Jacinta').waitFor();
  });

  it('CONF-19 accepts each of the 16 time zones of the screen', async () => {
    const { owner, page } = await newStore();
    const zones = await findField(page, 'Fuso horário')
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
    expect(zones).toHaveLength(16);

    const refused: string[] = [];
    for (const timezone of zones) {
      const values = { ...settingsOf(owner), timezone };
      const status = await callApi(page, 'PUT', '/api/v1/store/settings', values);
      if (status !== 200) refused.push(`${timezone} ${status}`);
    }

    expect(refused).toEqual([]);
  });

  it('CONF-15 CONF-16 closes the settings to a real staff, on the screen and in the api', async () => {
    const owner = newOwner();
    const staff = newOwner();
    await signUp(owner);
    const page = await signUp(staff);
    // There is no invitation yet: the link is written by hand.
    await database.query(
      'florize_migrator',
      `UPDATE memberships SET revoked_at = now()
       WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
      [staff.email],
    );
    await database.query(
      'florize_migrator',
      `INSERT INTO memberships (tenant_id, user_id, role)
       SELECT t.id, u.id, 'staff' FROM tenants t, users u WHERE t.slug = $1 AND u.email = $2`,
      [owner.slug, staff.email],
    );

    await page.goto(`${browser.url}${PATH}`);

    await page
      .getByRole('heading', { name: 'Só a dona ou o dono pode abrir as configurações' })
      .waitFor();
    expect(await page.getByRole('textbox').count()).toBe(0);
    expect(await callApi(page, 'GET', '/api/v1/store/settings')).toBe(403);
    expect(await callApi(page, 'PUT', '/api/v1/store/settings', settingsOf(owner))).toBe(403);
    expect(await callApi(page, 'PUT', '/api/v1/store/publication', { isPublished: true })).toBe(
      403,
    );
  });
});
