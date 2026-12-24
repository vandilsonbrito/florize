import { readdir } from 'node:fs/promises';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack, ROOT, SERVICES, type Stack } from './stack.ts';

describe('local environment', () => {
  let stack: Stack;

  beforeAll(async () => {
    stack = await createStack();
    await stack.start();
  });

  afterAll(async () => {
    await stack?.remove();
  });

  it('FUND-01 starts the web, the api, the worker, PostgreSQL, Mailpit and the file server', async () => {
    const running = (await stack.compose('ps', '--services', '--status', 'running')).trim();
    expect(running.split('\n').sort()).toEqual(SERVICES);
    for (const service of SERVICES) {
      expect((await stack.inspect(service)).State.Health?.Status, service).toBe('healthy');
    }

    const { WEB_PORT, API_PORT, MAILPIT_UI_PORT, S3_PORT } = stack.ports;
    const page = await fetch(`http://127.0.0.1:${WEB_PORT}`);
    expect(await page.text()).toContain('Situação da api: funcionando');
    const health = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/health`);
    expect(await health.json()).toEqual({ status: 'ok', database: 'up' });
    expect((await fetch(`http://127.0.0.1:${MAILPIT_UI_PORT}`)).status).toBe(200);
    // The file server is up and refuses a request without a signature.
    expect((await fetch(`http://127.0.0.1:${S3_PORT}`)).status).toBe(403);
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

    expect(secrets).toHaveLength(8);
    for (const secret of secrets) expect(secret).toMatch(/^local-only-/);
    expect(urls).toHaveLength(4);
    for (const url of urls) expect(Object.keys(config.services)).toContain(url.hostname);
  });

  it('FUND-11 keeps every e-mail in Mailpit and delivers none', async () => {
    const mailpit = `http://127.0.0.1:${stack.ports.MAILPIT_UI_PORT}/api/v1`;
    await sendMail(stack.ports.MAILPIT_SMTP_PORT, 'customer@example.com', 'Order 1');
    await sendMail(stack.ports.MAILPIT_SMTP_PORT, 'shop@example.org', 'Order 2');

    const { messages } = (await (await fetch(`${mailpit}/messages`)).json()) as {
      messages: { ID: string; Subject: string; To: { Address: string }[] }[];
    };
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

  it('FUND-06 keeps the database and the files after a stop, even with new containers', async () => {
    await stack.sql('CREATE TABLE kept (id int); INSERT INTO kept VALUES (7)');
    await stack.s3('florize-photos/kept.txt', '--request', 'PUT', '--data-binary', 'a photo');
    const expectData = async () => {
      expect(await stack.sql('SELECT id FROM kept')).toBe('7');
      expect(await stack.s3('florize-photos/kept.txt')).toBe('a photo');
    };
    await expectData();
    const before = await stack.inspect('postgres');

    await stack.compose('stop');
    await stack.start();
    await expectData();

    await stack.compose('down');
    await stack.start();
    expect((await stack.inspect('postgres')).Id).not.toBe(before.Id);
    await expectData();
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
