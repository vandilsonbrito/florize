import { createHash } from 'node:crypto';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { startProcess } from '../../api/test/processes';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const SESSION_COOKIE = '__Host-florize_session';
const PASSWORD = 'uma senha de teste';
const NO_STORE = 'Sua conta não participa de nenhuma loja';

interface Owner {
  name: string;
  email: string;
  store: string;
  slug: string;
}

describe('the way into the dashboard, with the real api and database', () => {
  let database: TestDatabase;
  let browser: TestBrowser;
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

  const query = <Row extends Record<string, unknown>>(sql: string, values: unknown[]) =>
    database.query<Row>('florize_migrator', sql, values);

  const readMemberships = (email: string) =>
    query<{ store: string; slug: string; role: string; active: boolean }>(
      `SELECT t.name AS store, t.slug, m.role, m.revoked_at IS NULL AS active
       FROM users u JOIN memberships m ON m.user_id = u.id JOIN tenants t ON t.id = m.tenant_id
       WHERE u.email = $1 ORDER BY m.created_at`,
      [email],
    );

  const readSessions = (email: string) =>
    query<{ hash: string }>(
      `SELECT encode(s.token_hash, 'hex') AS hash FROM sessions s
       JOIN users u ON u.id = s.user_id WHERE u.email = $1`,
      [email],
    );

  const revoke = (email: string) =>
    query(
      `UPDATE memberships SET revoked_at = now()
       WHERE revoked_at IS NULL AND user_id = (SELECT id FROM users WHERE email = $1)`,
      [email],
    );

  const readPath = (page: Page) => new URL(page.url()).pathname;
  const findMenu = (page: Page) => page.getByRole('complementary');
  const clickMenu = (page: Page, name: string) =>
    findMenu(page).getByRole('link', { name }).click();
  const readCookie = async (page: Page) =>
    (await page.context().cookies()).find(({ name }) => name === SESSION_COOKIE);

  /** Each page is a browser of its own, with its own cookies. */
  async function open(path: string): Promise<Page> {
    const page = await browser.openPage({ path });
    await page.waitForLoadState('networkidle');
    return page;
  }

  async function fillStore(page: Page, { store, slug }: Owner): Promise<void> {
    await page.getByLabel('Nome da loja').fill(store);
    await page.getByLabel('Endereço da loja online').fill(slug);
  }

  async function signUp(owner: Owner): Promise<Page> {
    const page = await open('/cadastro');
    await waitForForm(page);
    await fillStore(page, owner);
    await page.getByLabel('Seu nome').fill(owner.name);
    await page.getByLabel('E-mail').fill(owner.email);
    await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Criar loja' }).click();
    await page.waitForURL('**/painel/agenda');
    return page;
  }

  async function fillSignIn(page: Page, { email }: Owner): Promise<void> {
    await waitForForm(page);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
  }

  async function signIn(owner: Owner): Promise<Page> {
    const page = await open('/entrar');
    await fillSignIn(page, owner);
    await page.waitForURL('**/painel/pedidos');
    return page;
  }

  async function signOut(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.waitForURL('**/entrar');
  }

  it('AUTH-03 AUTH-05 creates the store, the account and the owner, and opens the schedule', async () => {
    const owner = newOwner();

    const page = await signUp(owner);

    expect(await findMenu(page).innerText()).toContain(owner.store);
    expect(await readMemberships(owner.email)).toEqual([
      { store: owner.store, slug: owner.slug, role: 'owner', active: true },
    ]);
  });

  it('AUTH-24 keeps a token of 256 bits in a closed cookie, and only its hash in the database', async () => {
    const owner = newOwner();

    const page = await signUp(owner);

    const cookie = await readCookie(page);
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });
    expect(Buffer.from(cookie?.value ?? '', 'base64url')).toHaveLength(32);
    const hash = createHash('sha256')
      .update(cookie?.value ?? '')
      .digest('hex');
    expect(await readSessions(owner.email)).toEqual([{ hash }]);
  });

  it('AUTH-15 signs in to the orders with the password of the sign up', async () => {
    const owner = newOwner();
    await signOut(await signUp(owner));

    const page = await signIn(owner);

    expect(await findMenu(page).innerText()).toContain(`${owner.name}, dona ou dono`);
  });

  it('AUTH-28 ends the session in the database, and keeps the other browser signed in', async () => {
    const owner = newOwner();
    const first = await signUp(owner);
    const second = await signIn(owner);
    expect(await readSessions(owner.email)).toHaveLength(2);

    await signOut(first);

    expect(await readCookie(first)).toBeUndefined();
    expect(await readSessions(owner.email)).toHaveLength(1);
    await clickMenu(second, 'Produtos');
    await second.getByRole('heading', { level: 1, name: 'Produtos' }).waitFor();
  });

  it('AUTH-34 shows each of two people signed in at the same time only their store', async () => {
    const owners = [newOwner(), newOwner()] as const;
    const pages = await Promise.all(owners.map(signUp));

    for (const area of ['Pedidos', 'Configurações']) {
      await Promise.all(pages.map((page) => clickMenu(page, area)));
      await Promise.all(
        pages.map((page) => page.getByRole('heading', { level: 1, name: area }).waitFor()),
      );
      for (const [index, page] of pages.entries()) {
        const body = await page.locator('body').innerText();
        expect(body).toContain(owners[index]?.store);
        expect(body).not.toContain(owners[1 - index]?.store);
      }
    }
  });

  it('AUTH-33 leads to /entrar with a notice when the session ended in another tab', async () => {
    const owner = newOwner();
    const page = await signUp(owner);
    const otherTab = await page.context().newPage();
    await otherTab.goto(`${browser.url}/painel/pedidos`);
    await otherTab.waitForLoadState('networkidle');
    await signOut(otherTab);

    await clickMenu(page, 'Produtos');

    await page.waitForURL('**/entrar?sessao=encerrada');
    expect(await page.getByRole('status').innerText()).toContain('Sua sessão terminou');
    expect(await page.locator('body').innerText()).not.toContain(owner.store);
  });

  it('AUTH-63 leads to /sem-loja on the next action after the link is revoked, and at sign in', async () => {
    const owner = newOwner();
    const page = await signUp(owner);
    await revoke(owner.email);

    await clickMenu(page, 'Produtos');

    await page.getByRole('heading', { level: 1, name: NO_STORE }).waitFor();
    expect(readPath(page)).toBe('/sem-loja');
    expect(await page.locator('body').innerText()).not.toContain(owner.store);
    await signOut(page);
    await fillSignIn(page, owner);
    await page.waitForURL('**/sem-loja');
    expect(await page.getByRole('link', { name: 'Cadastrar minha loja' }).isVisible()).toBe(true);
    expect(await page.getByRole('button', { name: 'Sair' }).isVisible()).toBe(true);
  });

  it('AUTH-64 creates a new store for the account that has none, asking only for the store', async () => {
    const owner = newOwner();
    const page = await signUp(owner);
    await revoke(owner.email);
    await page.goto(`${browser.url}/sem-loja`);
    await page.getByRole('link', { name: 'Cadastrar minha loja' }).click();
    await page.waitForURL('**/cadastro');
    await waitForForm(page);
    expect(await page.locator('label').allInnerTexts()).toEqual([
      'Nome da loja',
      'Endereço da loja online',
    ]);
    const next = newOwner();

    await fillStore(page, next);
    await page.getByRole('button', { name: 'Criar loja' }).click();

    await page.waitForURL('**/painel/agenda');
    expect(await readMemberships(owner.email)).toEqual([
      { store: owner.store, slug: owner.slug, role: 'owner', active: false },
      { store: next.store, slug: next.slug, role: 'owner', active: true },
    ]);
  });

  it('AUTH-48 gives the staff the short menu and the name of the owner in a closed area', async () => {
    const owner = newOwner();
    const staff = newOwner();
    await signOut(await signUp(owner));
    await signOut(await signUp(staff));
    // There is no invitation yet: the link is written by hand.
    await revoke(staff.email);
    await query(
      `INSERT INTO memberships (tenant_id, user_id, role)
       SELECT t.id, u.id, 'staff' FROM tenants t, users u WHERE t.slug = $1 AND u.email = $2`,
      [owner.slug, staff.email],
    );

    const page = await signIn(staff);

    expect(await findMenu(page).getByRole('link').allInnerTexts()).toEqual([
      'Pedidos',
      'Produtos',
      'Agenda',
    ]);
    expect(await findMenu(page).innerText()).toContain(owner.store);
    await page.goto(`${browser.url}/painel/equipe`);
    const body = await page.locator('body').innerText();
    expect(body).toContain('Só a dona ou o dono pode abrir a equipe');
    expect(body).toContain(`Peça a Marina para fazer a mudança.`);
    expect(body).not.toContain(staff.store);
  });

  it.each([
    ['from another site', { Origin: 'http://other.example' }],
    ['without Origin', undefined],
  ])('AUTH-32 refuses a write %s through the web, and changes nothing', async (_, origin) => {
    const { name, email, store, slug } = newOwner();

    const response = await fetch(`${browser.url}/api/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...origin },
      body: JSON.stringify({ storeName: store, slug, name, email, password: PASSWORD }),
    });

    expect(response.status).toBe(403);
    expect(await query('SELECT 1 FROM users WHERE email = $1', [email])).toEqual([]);
    expect(await query('SELECT 1 FROM tenants WHERE slug = $1', [slug])).toEqual([]);
  });
});
