import { createServer, connect, type AddressInfo, type Server, type Socket } from 'node:net';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { startMailpit, type ReceivedEmail, type TestMailpit } from '../../api/test/mailpit';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { killProcesses, startProcess, type TestProcess } from '../../api/test/processes';
import { TEST_LINK_TOKEN_SECRET } from '../../api/test/test-env';
import { waitForForm } from './forms';
import { startWeb } from './web-server';

const OWNER = { name: 'Marina Lopes', email: 'marina@exemplo.com' };
const STAFF = { name: 'André Lima', email: 'andre@exemplo.com' };
const STORE = 'Casa Jacinta';
const PASSWORD = 'uma senha de teste';
const NEW_PASSWORD = 'outra senha de teste';
const INVITATION_LINK = /http:\/\/localhost:\d+\/convite\/([\w-]{43})/;
const RESET_LINK = /http:\/\/localhost:\d+\/recuperar-senha\/([\w-]{43})/;
// The machine of the CI is slow.
const PATIENCE = { timeout: 60_000, interval: 100 };

/**
 * Stands between the worker and Mailpit, to fail as an e-mail service does.
 * `silent`: takes the connection and never answers. `unconfirmed`: delivers the message, and the
 * worker never hears that it did.
 */
type Mode = 'up' | 'down' | 'silent' | 'unconfirmed';

interface Relay {
  url: string;
  mode: Mode;
  connections: number;
  stop(): void;
}

async function startRelay(smtpUrl: string): Promise<Relay> {
  const { hostname, port } = new URL(smtpUrl);
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    relay.connections += 1;
    sockets.add(socket);
    socket.on('error', () => undefined);
    if (relay.mode === 'down') return void socket.destroy();
    if (relay.mode !== 'silent') forward(socket, relay.mode);
  });

  function forward(socket: Socket, mode: Mode): void {
    const mailpit = connect(Number(port), hostname);
    sockets.add(mailpit);
    mailpit.on('error', () => socket.destroy());
    socket.on('close', () => mailpit.destroy());
    let sent = '';
    socket.on('data', (chunk: Buffer) => {
      // Only the tail: the end of the message may arrive in two parts.
      if (!sent.includes('\r\n.\r\n')) sent = sent.slice(-4) + chunk.toString('latin1');
      mailpit.write(chunk);
    });
    mailpit.on('data', (chunk: Buffer) => {
      if (mode !== 'unconfirmed' || !sent.includes('\r\n.\r\n')) socket.write(chunk);
    });
  }

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const relay: Relay = {
    url: `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`,
    mode: 'up',
    connections: 0,
    stop() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
  return relay;
}

describe('the team and password journeys, with the real api, worker, database and e-mail', () => {
  let database: TestDatabase;
  let mailpit: TestMailpit;
  let relay: Relay;
  let browser: Browser;
  let url: string;
  let api: TestProcess;
  let web: TestProcess;
  let worker: TestProcess;
  const workers: TestProcess[] = [];
  let pages: Page[] = [];
  let owner: Page;
  /** What no log may have. */
  const secrets = new Set([
    ...['Marina', 'Lopes', 'André', 'Lima', OWNER.email, STAFF.email],
    ...[PASSWORD, NEW_PASSWORD],
  ]);

  beforeAll(async () => {
    [database, mailpit] = await Promise.all([startPostgres(), startMailpit()]);
    await migrate(database.url('florize_migrator'));
    relay = await startRelay(mailpit.smtpUrl);
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    url = await startWeb({ API_URL: `http://127.0.0.1:${port}` }, (process) => (web = process));
    api = startProcess('dist/main.js', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      S3_BUCKET: 'test-only-bucket',
      S3_REGION: 'us-east-1',
      WEB_ORIGIN: url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    browser = await chromium.launch();
    owner = await signUp();
  }, 180_000);

  beforeEach(async () => {
    relay.mode = 'up';
    await mailpit.clear();
    worker = await startWorker();
  });

  afterEach(async () => {
    await worker.stop('SIGKILL');
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.close();
    killProcesses();
    relay?.stop();
    await Promise.all([database?.stop(), mailpit?.stop()]);
  });

  async function startWorker(): Promise<TestProcess> {
    const started = startProcess('dist/worker.js', {
      DATABASE_URL: database.url('florize_app'),
      // The one of the api, or the links of the e-mails would not open.
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: url,
      SMTP_URL: relay.url,
      EMAIL_FROM: 'nao-responda@florize.local',
      OUTBOX_RETRY_BASE_SECONDS: '0.5',
    });
    workers.push(started);
    await started.waitForLog('worker ready', 1, 30_000);
    return started;
  }

  async function newPage(path: string): Promise<Page> {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(new URL(path, url).href);
    return page;
  }

  /** Closed at the end of the test. */
  async function open(path: string): Promise<Page> {
    const page = await newPage(path);
    pages.push(page);
    return page;
  }

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const clickButton = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  const findRow = (page: Page, text: string) =>
    page.getByRole('main').locator('tbody tr').filter({ hasText: text });

  async function fill(page: Page, fields: Record<string, string>): Promise<void> {
    await waitForForm(page);
    for (const [label, value] of Object.entries(fields)) await findField(page, label).fill(value);
  }

  async function rememberSession(page: Page): Promise<void> {
    const cookies = await page.context().cookies();
    expect(cookies).toHaveLength(1);
    secrets.add(cookies[0]!.value);
  }

  async function signUp(): Promise<Page> {
    const page = await newPage('/cadastro');
    await fill(page, {
      'Nome da loja': STORE,
      'Endereço da loja online': 'casa-jacinta',
      'Seu nome': OWNER.name,
      'E-mail': OWNER.email,
      Senha: PASSWORD,
    });
    await clickButton(page, 'Criar loja');
    await page.waitForURL('**/painel/agenda');
    await rememberSession(page);
    return page;
  }

  /** A call to the api from the page, with its cookie and its origin. */
  const callApi = (page: Page, method: string, path: string, values?: object) =>
    page.evaluate(
      async ([method, path, body]) => {
        const response = await fetch(path!, {
          method: method!,
          ...(body && { headers: { 'Content-Type': 'application/json' }, body }),
        });
        const text = await response.text();
        return {
          status: response.status,
          code: text ? (JSON.parse(text) as { code?: string }).code : undefined,
        };
      },
      [method, path, values && JSON.stringify(values)] as const,
    );

  /** A call through the web as the reverse proxy in front of it sends it, with who is calling. */
  async function send(path: string, ip: string, body: object): Promise<number> {
    const response = await fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: url, 'X-Forwarded-For': ip },
      body: JSON.stringify(body),
    });
    return response.status;
  }

  const waitForEmails = (to: string, count = 1) =>
    vi.waitFor(async () => {
      const emails = (await mailpit.emails()).filter((email) => email.to.includes(to));
      expect(emails.length).toBeGreaterThanOrEqual(count);
      return emails;
    }, PATIENCE);

  function linkOf(email: ReceivedEmail | undefined, pattern = INVITATION_LINK): string {
    const [link, token] = pattern.exec(email?.text ?? '') ?? [];
    expect(link, email?.text).toBeDefined();
    secrets.add(token!);
    return link!;
  }

  /** By the api, from the page of the owner. */
  async function invite(email: string): Promise<void> {
    secrets.add(email);
    const answer = await callApi(owner, 'POST', '/api/v1/team/invitations', { email });
    expect(answer.status).toBe(201);
  }

  async function openTeam(): Promise<Page> {
    await owner.goto(`${url}/painel/equipe`);
    await owner.getByRole('heading', { level: 1, name: 'Equipe' }).waitFor();
    return owner;
  }

  async function inviteOnScreen(email: string): Promise<void> {
    const page = await openTeam();
    await clickButton(page, 'Convidar pessoa');
    await fill(page, { 'E-mail': email });
    await clickButton(page, 'Enviar convite');
    await findRow(page, email).waitFor();
  }

  async function removeStaff(): Promise<void> {
    const page = await openTeam();
    await findRow(page, STAFF.email).getByRole('button', { name: 'Remover' }).click();
    await clickButton(page, 'Remover acesso');
    await findRow(page, STAFF.email).waitFor({ state: 'detached' });
  }

  async function signIn(password: string): Promise<Page> {
    const page = await open('/entrar');
    await fill(page, { 'E-mail': STAFF.email, Senha: password });
    await clickButton(page, 'Entrar');
    await page.waitForURL('**/painel/pedidos');
    await rememberSession(page);
    return page;
  }

  it('TEAM-31 TEAM-50 invites, accepts by the link of the e-mail and loses access when removed', async () => {
    await inviteOnScreen(STAFF.email);
    const [email] = await waitForEmails(STAFF.email);

    const page = await open(linkOf(email));
    await fill(page, { 'Seu nome': STAFF.name, 'Crie uma senha': PASSWORD });
    await clickButton(page, 'Aceitar convite');
    await page.waitForURL('**/painel/pedidos');
    await rememberSession(page);
    await page.getByRole('complementary').getByText(STORE).waitFor();
    expect(await callApi(page, 'GET', '/api/v1/team/members')).toEqual({
      status: 403,
      code: 'FORBIDDEN',
    });

    await removeStaff();

    // The session of the person is still open, and the next request already has no store.
    expect(await callApi(page, 'GET', '/api/v1/team/members')).toEqual({
      status: 403,
      code: 'NO_ACTIVE_STORE',
    });
    await page.goto(`${url}/painel/pedidos`);
    await page.waitForURL('**/sem-loja');
  });

  it('TEAM-39 counts the attempts by the address of who calls, on the forwarded routes', async () => {
    // The person removed above has an account, and is invited again.
    await invite(STAFF.email);
    const [email] = await waitForEmails(STAFF.email);
    const token = INVITATION_LINK.exec(linkOf(email))![1]!;
    const attempt = (ip: string) =>
      send(`/api/v1/invitation-links/${token}/acceptance`, ip, { password: 'senha errada aqui' });

    for (let index = 0; index < 5; index += 1) expect(await attempt('203.0.113.7')).toBe(401);

    expect(await attempt('203.0.113.7')).toBe(429);
    expect(await attempt('203.0.113.8')).toBe(401);
  });

  it('TEAM-43 lets who has an account accept with the password it already has', async () => {
    // The invitation of the test above is still open.
    await openTeam();
    await findRow(owner, STAFF.email).getByRole('button', { name: 'Reenviar convite' }).click();
    const emails = await waitForEmails(STAFF.email);

    const page = await open(linkOf(emails.at(-1)));
    await fill(page, { 'Sua senha': PASSWORD });
    await clickButton(page, 'Aceitar convite');

    await page.waitForURL('**/painel/pedidos');
    await rememberSession(page);
    await page.getByRole('complementary').getByText(STORE).waitFor();
  });

  it('TEAM-75 shows that the previous link does not work after a resend', async () => {
    const invited = 'julia@exemplo.com';
    await invite(invited);
    const [first] = await waitForEmails(invited);
    const previous = linkOf(first);
    const team = await openTeam();

    await findRow(team, invited).getByRole('button', { name: 'Reenviar convite' }).click();
    const [, second] = await waitForEmails(invited, 2);
    const current = linkOf(second);

    expect(current).not.toBe(previous);
    const old = await open('/entrar');
    expect((await old.goto(previous))?.status()).toBe(404);
    await old.getByRole('heading', { name: 'Este convite não vale mais' }).waitFor();
    const page = await open('/entrar');
    expect((await page.goto(current))?.status()).toBe(200);
    await findField(page, 'Seu nome').waitFor();
  });

  it('TEAM-11 accepts the invitation with the e-mail service down and sends when it is back', async () => {
    const invited = 'bruno@exemplo.com';
    relay.mode = 'down';

    await invite(invited);
    await worker.waitForLog('task failed', 2, 60_000);
    expect(await mailpit.emails()).toEqual([]);
    relay.mode = 'up';

    const [email] = await waitForEmails(invited);
    const page = await open('/entrar');
    expect((await page.goto(linkOf(email)))?.status()).toBe(200);
  });

  it('TEAM-05 TEAM-06 sends the e-mail in ten of ten runs that kill the worker', async () => {
    await worker.stop('SIGKILL');

    for (let run = 1; run <= 10; run += 1) {
      const invited = `pessoa-${run}@exemplo.com`;
      // Killed before the service takes the message, and after it took it, in turns.
      const delivered = run % 2 === 0;
      relay.mode = delivered ? 'unconfirmed' : 'silent';
      const connections = relay.connections;
      await invite(invited);
      const killed = await startWorker();
      if (delivered) await waitForEmails(invited);
      else await vi.waitFor(() => expect(relay.connections).toBeGreaterThan(connections), PATIENCE);
      await killed.stop('SIGKILL');
      // The lock of a task lasts a minute. The test does not wait for it.
      await database.query(
        'florize_migrator',
        `UPDATE outbox_messages SET locked_until = now() - interval '1 hour'
         WHERE processed_at IS NULL`,
      );
      relay.mode = 'up';

      worker = await startWorker();
      const emails = await waitForEmails(invited, delivered ? 2 : 1);

      expect(new Set(emails.map((email) => linkOf(email))).size, `run ${run}`).toBe(1);
      await worker.waitForLog('task completed', 1, 60_000);
      await worker.stop('SIGKILL');
    }

    const pending = await database.query(
      'florize_migrator',
      'SELECT 1 FROM outbox_messages WHERE processed_at IS NULL',
    );
    expect(pending).toEqual([]);
  }, 600_000);

  it('TEAM-64 ends the sessions of two browsers and lets in who was blocked', async () => {
    const first = await signIn(PASSWORD);
    const second = await signIn(PASSWORD);
    const attempt = (password: string) =>
      send('/api/v1/session', '203.0.113.9', { email: STAFF.email, password });
    for (let index = 0; index < 5; index += 1) await attempt('senha errada aqui');
    expect(await attempt(PASSWORD)).toBe(429);

    const page = await open('/recuperar-senha');
    await fill(page, { 'E-mail': STAFF.email });
    await clickButton(page, 'Enviar link');
    const [email] = await waitForEmails(STAFF.email);
    await page.goto(linkOf(email, RESET_LINK));
    await fill(page, { 'Senha nova': NEW_PASSWORD });
    await clickButton(page, 'Salvar senha');
    await page.waitForURL('**/entrar?senha=trocada');

    for (const open of [first, second]) {
      await open.goto(`${url}/painel/pedidos`);
      await open.waitForURL('**/entrar**');
    }
    expect(await attempt(PASSWORD)).toBe(401);
    expect(await attempt(NEW_PASSWORD)).toBe(204);
  });

  // The last one: it reads what the journeys above made the three processes write.
  it('TEAM-70 keeps e-mail, name, password and token out of every log', () => {
    const logs = {
      api: api.output(),
      web: web.output(),
      worker: workers.map((process) => process.output()).join(''),
    };
    expect(logs.api).toContain('invitation created');
    expect(logs.worker).toContain('task failed');
    expect(logs.worker).toContain('task completed');

    for (const [name, output] of Object.entries(logs)) {
      expect(
        [...secrets].filter((secret) => output.includes(secret)),
        name,
      ).toEqual([]);
    }
  });
});
