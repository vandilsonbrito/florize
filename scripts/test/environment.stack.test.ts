import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createStack, listVersionedFiles, ROOT, SERVICES, type Stack } from './stack.ts';

const run = promisify(execFile);
const SLOW_IMAGE = 'florize-test-slow';

describe('local environment', () => {
  let stack: Stack;
  let firstOutput: string;

  beforeAll(async () => {
    stack = await createStack();
    firstOutput = await stack.start();
  });

  afterAll(async () => {
    await stack?.remove();
    await run('docker', ['image', 'rm', '--force', SLOW_IMAGE]);
  });

  /** Docker Compose reads this file together with compose.yaml. */
  async function withOverride(yaml: string, action: () => Promise<void>): Promise<void> {
    const file = join(stack.directory, 'compose.override.yaml');
    await writeFile(file, yaml);
    try {
      await action();
    } finally {
      await rm(file);
    }
  }

  async function saveData(): Promise<void> {
    await stack.sql('CREATE TABLE IF NOT EXISTS kept (id int); INSERT INTO kept VALUES (7)');
    await stack.s3('florize-photos/kept.txt', '--request', 'PUT', '--data-binary', 'a photo');
    await sendMail(stack.ports.MAILPIT_SMTP_PORT, 'customer@example.com', 'Kept order');
  }

  async function expectData(): Promise<void> {
    expect(await stack.sql('SELECT DISTINCT id FROM kept')).toBe('7');
    expect(await stack.s3('florize-photos/kept.txt')).toBe('a photo');
    expect((await readMail()).map(({ Subject }) => Subject)).toContain('Kept order');
  }

  async function readMail(): Promise<{ ID: string; Subject: string; To: { Address: string }[] }[]> {
    const url = `http://127.0.0.1:${stack.ports.MAILPIT_UI_PORT}/api/v1/messages`;
    const { messages } = (await (await fetch(url)).json()) as {
      messages: { ID: string; Subject: string; To: { Address: string }[] }[];
    };
    return messages;
  }

  it('FUND-01 starts the web, the api, the worker, PostgreSQL, Mailpit and the file server', async () => {
    const running = (await stack.compose('ps', '--services', '--status', 'running')).trim();
    expect(running.split('\n').sort()).toEqual(SERVICES);
    for (const service of SERVICES) {
      expect((await stack.inspect(service)).State.Health?.Status, service).toBe('healthy');
    }

    const { WEB_PORT, API_PORT, MAILPIT_UI_PORT, S3_PORT } = stack.ports;
    const page = await fetch(`http://127.0.0.1:${WEB_PORT}`);
    expect(await page.text()).toContain('Entrar no painel</h1>');
    const healthFromWeb = await fetch(`http://127.0.0.1:${WEB_PORT}/api/v1/health`);
    expect(await healthFromWeb.json()).toEqual({ status: 'ok', database: 'up' });
    const health = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/health`);
    expect(await health.json()).toEqual({ status: 'ok', database: 'up' });
    expect((await fetch(`http://127.0.0.1:${MAILPIT_UI_PORT}`)).status).toBe(200);
    // The file server is up and refuses a request without a signature.
    expect((await fetch(`http://127.0.0.1:${S3_PORT}`)).status).toBe(403);
  });

  it('FUND-02 starts from a copy with only the versioned files, without creating any', async () => {
    const versioned = await listVersionedFiles();
    const entries = await readdir(stack.directory, { recursive: true, withFileTypes: true });
    const paths = entries.map((entry) => ({
      path: relative(stack.directory, join(entry.parentPath, entry.name)),
      isDirectory: entry.isDirectory(),
    }));
    const files = paths.filter(({ isDirectory }) => !isDirectory).map(({ path }) => path);

    expect(files.sort()).toEqual(versioned);
    // Docker creates a directory in the place of a missing file.
    const created = paths.filter(
      ({ path, isDirectory }) =>
        isDirectory && !versioned.some((file) => file.startsWith(`${path}/`)),
    );
    expect(created).toEqual([]);
    expect(files.filter((file) => /(^|\/)(\.env|node_modules|dist)/.test(file))).toEqual([]);
  });

  it('FUND-03 shows the addresses of the web, the api and the mailbox, with the ports in use', async () => {
    const { WEB_PORT, API_PORT, MAILPIT_UI_PORT } = stack.ports;
    const addresses = firstOutput.match(/http:\/\/localhost:\S+/g);

    expect(addresses).toEqual([
      `http://localhost:${WEB_PORT}`,
      `http://localhost:${WEB_PORT}/componentes`,
      `http://localhost:${API_PORT}/api/v1/health`,
      `http://localhost:${MAILPIT_UI_PORT}`,
    ]);
    for (const address of addresses ?? []) expect((await fetch(address)).status, address).toBe(200);
  });

  it('DSYS-142 shows the address of the components page, which opens in the image', async () => {
    const [address = ''] = firstOutput.match(/http:\S+\/componentes/) ?? [];
    expect(address).toBe(`http://localhost:${stack.ports.WEB_PORT}/componentes`);

    const response = await fetch(address);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Componentes próprios do Florize');
  });

  it('publishes ports only on this machine and runs the project images as a common user', async () => {
    for (const service of SERVICES) {
      const { HostConfig } = await stack.inspect(service);
      for (const { HostIp } of Object.values(HostConfig.PortBindings ?? {}).flat()) {
        expect(HostIp, service).toBe('127.0.0.1');
      }
    }
    for (const service of ['api', 'worker', 'web', 'migrate']) {
      expect((await stack.inspect(service)).Config.User, service).toBe('node');
    }
  });

  it('FUND-04 applies every migration to the empty database before the api starts', async () => {
    const files = await readdir(join(ROOT, 'apps/api/prisma/migrations'), { withFileTypes: true });
    const migrations = files.filter((file) => file.isDirectory()).map((file) => file.name);
    const applied = await stack.sql(
      `SELECT migration_name FROM _prisma_migrations
       WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`,
    );
    expect(migrations.length).toBeGreaterThan(0);
    expect(applied.split('\n')).toEqual(migrations.sort());

    const migrate = await stack.inspect('migrate');
    const api = await stack.inspect('api');
    expect(migrate.State.ExitCode).toBe(0);
    expect(Date.parse(migrate.State.FinishedAt)).toBeLessThan(Date.parse(api.State.StartedAt));
  });

  it('FUND-10 uses only credentials made for this environment and no external service', async () => {
    // The environment under test got no variable besides its ports: see createStack().
    const config = JSON.parse(await stack.compose('config', '--format', 'json')) as {
      services: Record<string, { environment?: Record<string, string> }>;
    };
    const variables = Object.values(config.services).flatMap((service) =>
      Object.entries(service.environment ?? {}),
    );
    const urls = variables.filter(([name]) => name.endsWith('URL')).map(([, url]) => new URL(url));
    const secrets = variables
      .filter(([name]) => /PASSWORD|KEY|SECRET|TOKEN/.test(name))
      .map(([, value]) => value)
      .concat(urls.map((url) => url.password).filter((password) => password !== ''));

    expect(secrets).toHaveLength(12);
    for (const secret of secrets) expect(secret).toMatch(/^local-only-/);
    expect(urls).toHaveLength(5);
    for (const url of urls) expect(Object.keys(config.services)).toContain(url.hostname);
  });

  it('PROD-27 gives the storage to the api only, with the port in use, default or not', async () => {
    const variables = async (service: string) => (await stack.inspect(service)).Config.Env;
    const api = await variables('api');
    expect(api).toContain('S3_BUCKET=florize-photos');
    expect(api).toContain('S3_ENDPOINT=http://seaweedfs:8333');
    // The one the browser reaches: the upload is signed for it.
    expect(api).toContain(`S3_PUBLIC_ENDPOINT=http://127.0.0.1:${stack.ports.S3_PORT}`);
    for (const service of ['worker', 'web', 'migrate']) {
      const names = await variables(service);
      expect(
        names.filter((entry) => /^(S3|AWS)_/.test(entry)),
        service,
      ).toEqual([]);
    }

    // Without any variable of this machine, as after a clone.
    const { stdout } = await run('docker', ['compose', 'config', '--format', 'json'], {
      cwd: stack.directory,
      env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
    const config = JSON.parse(stdout) as {
      services: Record<string, { environment: Record<string, string> }>;
    };
    expect(config.services.api!.environment.S3_PUBLIC_ENDPOINT).toBe('http://127.0.0.1:8333');
  });

  it('FUND-20 gives the api and the worker the application role, and the migrations another one', async () => {
    const roleOf = async (service: string, variable: string) => {
      const { Env } = (await stack.inspect(service)).Config;
      const url = Env.find((entry) => entry.startsWith(`${variable}=`))?.slice(variable.length + 1);
      return new URL(url ?? '').username;
    };

    expect(await roleOf('api', 'DATABASE_URL')).toBe('florize_app');
    expect(await roleOf('worker', 'DATABASE_URL')).toBe('florize_app');
    expect(await roleOf('migrate', 'MIGRATION_DATABASE_URL')).toBe('florize_migrator');
  });

  it('FUND-11 keeps every e-mail in Mailpit and delivers none', async () => {
    const mailpit = `http://127.0.0.1:${stack.ports.MAILPIT_UI_PORT}/api/v1`;
    await sendMail(stack.ports.MAILPIT_SMTP_PORT, 'customer@example.com', 'Order 1');
    await sendMail(stack.ports.MAILPIT_SMTP_PORT, 'shop@example.org', 'Order 2');

    const messages = await readMail();
    expect(messages.map(({ Subject, To }) => [Subject, To[0]?.Address]).sort()).toEqual([
      ['Order 1', 'customer@example.com'],
      ['Order 2', 'shop@example.org'],
    ]);

    // Without a relay, Mailpit has no server to hand a message to, even when asked to.
    const settings = (await (await fetch(`${mailpit}/webui`)).json()) as {
      MessageRelay: { Enabled: boolean };
    };
    expect(settings.MessageRelay.Enabled).toBe(false);
    const release = await fetch(`${mailpit}/message/${messages[0]?.ID}/release`, {
      method: 'POST',
      body: JSON.stringify({ To: ['customer@example.com'] }),
    });
    expect(release.ok).toBe(false);
    const { Config } = await stack.inspect('mailpit');
    expect(Config.Env.filter((variable) => /RELAY|FORWARD/.test(variable))).toEqual([]);
    expect(Config.Env).toContain('MP_MAX_MESSAGES=0');
  });

  it('FUND-33 runs the worker from the image of the api, with another entry point', async () => {
    const api = await stack.inspect('api');
    const worker = await stack.inspect('worker');

    expect(worker.Image).toBe(api.Image);
    expect(api.Config.Cmd).toEqual(['node', 'dist/main.js']);
    expect(worker.Config.Cmd).toEqual(['node', 'dist/worker.js']);
  });

  it('FUND-37 leaves the worker without a published port and without a listening one', async () => {
    const listening = async (service: string) => {
      const tables = ['cat', '/proc/net/tcp', '/proc/net/tcp6'];
      const sockets = (await stack.compose('exec', '-T', service, ...tables)).split('\n');
      return sockets
        .map((line) => line.trim().split(/\s+/))
        .filter(([, address, , state]) => {
          // 0A means listening. 0B00007F is 127.0.0.11, the name server of Docker.
          return state === '0A' && !address?.startsWith('0B00007F');
        });
    };

    expect((await stack.inspect('worker')).HostConfig.PortBindings ?? {}).toEqual({});
    expect(await listening('worker')).toEqual([]);
    // Shows that the check would notice an open port.
    expect(await listening('api')).toHaveLength(1);
  });

  it('FUND-05 keeps the services running and the data when the command is repeated', async () => {
    const readServices = () =>
      Promise.all(
        SERVICES.map(async (service) => {
          const { Id, State } = await stack.inspect(service);
          return { service, Id, StartedAt: State.StartedAt, health: State.Health?.Status };
        }),
      );
    await saveData();
    const before = await readServices();

    const { code, output } = await stack.up();

    expect(code, output).toBe(0);
    expect(output).toContain(`http://localhost:${stack.ports.WEB_PORT}`);
    expect(await readServices()).toEqual(before);
    await expectData();
  });

  it('FUND-06 keeps the database, the files and the e-mails after a stop, even with new containers', async () => {
    await saveData();
    await expectData();
    const before = await stack.inspect('postgres');
    const mail = await readMail();

    await stack.compose('stop');
    await stack.start();
    await expectData();
    expect(await readMail()).toEqual(mail);

    await stack.compose('down');
    await stack.start();
    expect((await stack.inspect('postgres')).Id).not.toBe(before.Id);
    await expectData();
    expect(await readMail()).toEqual(mail);
  });

  it('FUND-08 does not count the time to build the images', async () => {
    const limit = 25;
    // The comment changes each time, so the step is never taken from the cache.
    const override = `
      services:
        mailpit:
          image: ${SLOW_IMAGE}
          build:
            dockerfile_inline: |
              FROM axllent/mailpit:v1.35.1
              RUN sleep ${limit + 5} # florize ${Date.now()}
    `;
    await withOverride(override, async () => {
      const start = Date.now();
      const { code, output } = await stack.up({ UP_TIMEOUT_SECONDS: String(limit) });

      expect(code, output).toBe(0);
      expect(Date.now() - start).toBeGreaterThan(limit * 1_000);
    });
  });

  // The web waits for the api, and nothing waits for the worker.
  it.each(['api', 'worker'])(
    'FUND-08 fails and names the %s when it is the one',
    async (service) => {
      const override = `services: { ${service}: { healthcheck: { test: [CMD, 'false'] } } }`;
      await withOverride(override, async () => {
        const { code, output } = await stack.up({ UP_TIMEOUT_SECONDS: '20' });

        expect(code).toBe(1);
        expect(output.match(/^O serviço .+$/gm)).toEqual([
          `O serviço ${service} não ficou saudável em 20 segundos. Para ver o motivo: docker compose logs ${service}`,
        ]);
        expect(output).not.toMatch(/^\s+at /m);
      });
    },
  );

  it('FUND-08 fails and names a service that Docker already gave up on', async () => {
    const healthcheck = "{ test: [CMD, 'false'], start_period: 0s, interval: 1s, retries: 1 }";
    await withOverride(`services: { api: { healthcheck: ${healthcheck} } }`, async () => {
      const { code, output } = await stack.up();

      expect(code).toBe(1);
      expect(output.match(/^O serviço .+$/gm)).toEqual([
        'O serviço api não está saudável. Para ver o motivo: docker compose logs api',
      ]);
    });
  });

  describe('the way into the dashboard', () => {
    const person = {
      storeName: 'Casa Jacinta',
      slug: 'casa-jacinta',
      name: 'Marina Lopes',
      email: 'marina@exemplo.com',
      password: 'uma senha de teste',
    };
    let browser: Browser;

    beforeAll(async () => {
      // The tests before this one leave some services stopped.
      await stack.start();
      browser = await chromium.launch();
    });

    afterAll(async () => {
      await browser?.close();
    });

    const web = () => `http://localhost:${stack.ports.WEB_PORT}`;
    const countStores = () => stack.sql('SELECT count(*) FROM tenants');
    const countSessions = () => stack.sql('SELECT count(*) FROM sessions');

    async function open(path: string): Promise<Page> {
      const page = await (await browser.newContext()).newPage();
      await page.goto(`${web()}${path}`);
      return page;
    }

    async function signIn(): Promise<Page> {
      const page = await open('/entrar');
      await page.getByLabel('E-mail').fill(person.email);
      await page.getByLabel('Senha', { exact: true }).fill(person.password);
      await page.getByRole('button', { name: 'Entrar' }).click();
      await page.waitForURL('**/painel/pedidos');
      expect(await page.getByRole('complementary').innerText()).toContain(person.storeName);
      return page;
    }

    async function signOut(page: Page): Promise<void> {
      await page.getByRole('button', { name: 'Sair' }).click();
      await page.waitForURL('**/entrar');
    }

    it('AUTH-03 signs up through the containers, and writes in the database', async () => {
      const page = await open('/cadastro');
      await page.getByLabel('Nome da loja').fill(person.storeName);
      await page.getByLabel('Endereço da loja online').fill(person.slug);
      await page.getByLabel('Seu nome').fill(person.name);
      await page.getByLabel('E-mail').fill(person.email);
      await page.getByLabel('Senha', { exact: true }).fill(person.password);
      await page.getByRole('button', { name: 'Criar loja' }).click();

      await page.waitForURL('**/painel/agenda');
      expect(await stack.sql('SELECT slug FROM tenants')).toBe(person.slug);
      expect(await stack.sql('SELECT role FROM memberships WHERE revoked_at IS NULL')).toBe(
        'owner',
      );
      await signOut(page);
    });

    it('AUTH-15 signs in through the containers', async () => {
      const page = await signIn();
      expect(await countSessions()).toBe('1');

      await signOut(page);

      expect(await countSessions()).toBe('0');
      expect(await page.context().cookies()).toEqual([]);
    });

    it('AUTH-32 refuses the same sign up from another origin', async () => {
      const send = (origin: string) =>
        fetch(`${web()}/api/v1/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: origin },
          body: JSON.stringify({ ...person, slug: 'other-store', email: 'other@exemplo.com' }),
        });

      expect((await send('http://other.example')).status).toBe(403);
      expect(await countStores()).toBe('1');
      // Shows that only the origin was wrong.
      expect((await send(web())).status).toBe(201);
      expect(await countStores()).toBe('2');
    });

    it('AUTH-15 still signs in after the environment restarts', async () => {
      await stack.compose('down');
      await stack.start();

      await signOut(await signIn());
    });

    it('TEAM-13 receives the e-mail through the containers', async () => {
      // Already there after AUTH-03: this only makes the test work by itself too.
      const signUp = await fetch(`${web()}/api/v1/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: web() },
        body: JSON.stringify(person),
      });
      expect([201, 409]).toContain(signUp.status);

      const page = await open('/recuperar-senha');
      await page.getByLabel('E-mail').fill(person.email);
      await page.getByRole('button', { name: 'Enviar link' }).click();

      // The worker sends it after the answer.
      const id = await vi.waitFor(
        async () => {
          const sent = (await readMail()).find(({ To }) => To[0]?.Address === person.email);
          expect(sent).toBeDefined();
          return sent!.ID;
        },
        { timeout: 30_000, interval: 250 },
      );
      const mailpit = `http://127.0.0.1:${stack.ports.MAILPIT_UI_PORT}/api/v1`;
      try {
        const { Text } = (await (await fetch(`${mailpit}/message/${id}`)).json()) as {
          Text: string;
        };
        const [link = ''] = /http:\S+/.exec(Text) ?? [];
        expect(link.startsWith(`${web()}/recuperar-senha/`), link).toBe(true);

        const response = await page.goto(link);

        expect(response?.status()).toBe(200);
        await page.getByLabel('Senha nova').waitFor();
      } finally {
        // The other tests of this file count every message of the mailbox.
        await fetch(`${mailpit}/messages`, {
          method: 'DELETE',
          body: JSON.stringify({ IDs: [id] }),
        });
      }
    });

    const send = (method: string, path: string, body?: object, cookie = '') =>
      fetch(`${web()}/api/v1${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: web(), Cookie: cookie },
        body: body && JSON.stringify(body),
      });

    async function signInByApi(): Promise<string> {
      // Already there after AUTH-03: this only makes each test work by itself too.
      expect([201, 409]).toContain((await send('POST', '/signup', person)).status);
      const signedIn = await send('POST', '/session', person);
      const [cookie = ''] = (signedIn.headers.get('set-cookie') ?? '').split(';');
      return cookie;
    }

    // The beginning of a JPG, followed by made-up bytes.
    const jpg = (text: string) => [0xff, 0xd8, 0xff, 0xe0, ...Buffer.from(text)];
    const describeFile = (bytes: number[]) => ({
      size: bytes.length,
      sha256: createHash('sha256').update(new Uint8Array(bytes)).digest('base64'),
    });

    /** Sends both copies of the photo as the screen does, and saves a product that has it. */
    async function createProduct(cookie: string, name: string, photo: number[], copy: number[]) {
      const file = { contentType: 'image/jpeg', ...describeFile(photo), small: describeFile(copy) };
      const authorization = await send('POST', '/product-photos', file, cookie);
      expect(authorization.status).toBe(201);
      const { id, url, headers, small } = (await authorization.json()) as {
        id: string;
        url: string;
        headers: Record<string, string>;
        small: { url: string; headers: Record<string, string> };
      };
      expect(url.startsWith(`http://127.0.0.1:${stack.ports.S3_PORT}/`), url).toBe(true);

      // Sent by the browser, from the page of the web to the other address.
      const page = await open('/entrar');
      const sent = await page.evaluate(
        async ({ url, headers, photo }) => {
          const body = new Uint8Array(photo);
          return (await fetch(url, { method: 'PUT', headers, body })).status;
        },
        { url, headers, photo },
      );
      expect(sent).toBe(200);
      const body = new Uint8Array(copy);
      expect((await fetch(small.url, { method: 'PUT', headers: small.headers, body })).status).toBe(
        200,
      );

      const product = {
        id: randomUUID(),
        name,
        description: '',
        priceCents: 18900,
        photoIds: [id],
      };
      expect((await send('POST', '/products', product, cookie)).status).toBe(201);
      return product.id;
    }

    async function expectFile(url: string, bytes: number[]): Promise<void> {
      const opened = await fetch(url);
      expect(opened.status).toBe(200);
      expect([...new Uint8Array(await opened.arrayBuffer())]).toEqual(bytes);
    }

    it('PROD-14 uploads a photo through the containers, and opens it from the list', async () => {
      const cookie = await signInByApi();
      const photo = jpg('flores de teste');
      const id = await createProduct(cookie, 'Buquê de teste', photo, photo);

      const list = await send('GET', '/products', undefined, cookie);
      const { items } = (await list.json()) as { items: { id: string; photoUrl: string }[] };
      const { photoUrl } = items.find((item) => item.id === id)!;

      await expectFile(photoUrl, photo);
      expect((await fetch(photoUrl.slice(0, photoUrl.indexOf('?')))).status).toBe(403);
    });

    it('VITR-13 VITR-04 VITR-01 opens the storefront through the containers, until it closes', async () => {
      const cookie = await signInByApi();
      const settings = {
        name: person.storeName,
        slug: person.slug,
        phone: '41900000210',
        pickupAddress: 'Rua das Camélias, 210',
        timezone: 'America/Sao_Paulo',
        maxAdvanceDays: 30,
      };
      expect((await send('PUT', '/store/settings', settings, cookie)).ok).toBe(true);
      const publish = async (isPublished: boolean) =>
        expect((await send('PUT', '/store/publication', { isPublished }, cookie)).ok).toBe(true);
      await publish(true);
      const copy = jpg('copia pequena');
      const id = await createProduct(cookie, 'Buquê da vitrine', jpg('foto grande'), copy);

      // Without a session, as a customer.
      const list = await send('GET', `/stores/${person.slug}/products`);
      const { items } = (await list.json()) as { items: { id: string; photoUrl: string }[] };
      await expectFile(items.find((item) => item.id === id)!.photoUrl, copy);
      const store = `/loja/${person.slug}`;
      const pages = [store, `${store}/produtos/${id}`, `${store}/carrinho`];
      const statusOf = async (path: string) => (await fetch(`${web()}${path}`)).status;
      expect(await (await fetch(`${web()}${store}`)).text()).toContain('Buquê da vitrine');
      for (const path of pages) expect(await statusOf(path), path).toBe(200);

      await publish(false);

      for (const path of pages) expect(await statusOf(path), path).toBe(404);
      expect((await send('GET', `/stores/${person.slug}/products`)).status).toBe(404);
    });
  });

  // The last one: a failed migration stays recorded in the database.
  it('FUND-09 fails and names the migration that failed, also when repeated', async () => {
    const name = '20991231000000_broken';
    const directory = join(stack.directory, 'apps/api/prisma/migrations', name);
    await mkdir(directory);
    await writeFile(join(directory, 'migration.sql'), 'SELECT * FROM missing_table;\n');

    for (const attempt of ['first', 'second']) {
      const { code, output } = await stack.up();
      expect(code, attempt).toBe(1);
      expect(output, attempt).toContain(`A migration ${name} falhou.`);
      expect(output, attempt).not.toMatch(/^\s+at /m);
    }
  });
});

/** Speaks SMTP by itself: each line waits for the answer to the previous one. */
async function sendMail(port: number, to: string, subject: string): Promise<void> {
  const socket = connect(port, '127.0.0.1');
  const replies = createInterface({ input: socket })[Symbol.asyncIterator]();
  const send = async (text: string | null, code: string) => {
    if (text !== null) socket.write(`${text}\r\n`);
    let reply: string;
    do {
      reply = String((await replies.next()).value);
      // "250-" announces more lines of the same answer.
    } while (reply[3] === '-');
    expect(reply.slice(0, 3)).toBe(code);
  };

  await send(null, '220');
  await send('EHLO localhost', '250');
  await send('MAIL FROM:<no-reply@florize.example>', '250');
  await send(`RCPT TO:<${to}>`, '250');
  await send('DATA', '354');
  await send(`To: ${to}\r\nSubject: ${subject}\r\n\r\nHello\r\n.`, '250');
  await send('QUIT', '221');
  socket.destroy();
}
