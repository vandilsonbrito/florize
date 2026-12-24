import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { PORT_VARIABLES, PROJECT, ROOT, up } from './stack.ts';

const run = promisify(execFile);

describe('checks made before starting', () => {
  const servers: Server[] = [];

  afterEach(async () => {
    for (const server of servers.splice(0)) {
      server.close();
      await once(server, 'close');
    }
  });

  async function occupyPort(host?: string): Promise<number> {
    const server = createServer();
    servers.push(server);
    server.listen(0, host);
    await once(server, 'listening');
    return (server.address() as AddressInfo).port;
  }

  it.each([
    ['is off', { DOCKER_HOST: 'unix:///nonexistent/docker.sock' }],
    ['is not installed', { PATH: '/nonexistent' }],
  ])('FUND-130 fails and says that Docker must be on when it %s', async (_, env) => {
    const { code, output } = await up(ROOT, { ...process.env, ...env });

    expect(code).toBe(1);
    expect(output).toContain('O Docker precisa estar ligado');
    expect(output).not.toMatch(/^\s+at /m);
  });

  it('FUND-07 fails and shows each port in use with the variable that changes it', async () => {
    // Programs listen on this machine only or, like many development servers, on every address.
    const hosts = ['127.0.0.1', undefined];
    const taken = await Promise.all(PORT_VARIABLES.map((_, i) => occupyPort(hosts[i % 2])));
    const ports = Object.fromEntries(PORT_VARIABLES.map((name, i) => [name, String(taken[i])]));

    const { code, output } = await up(ROOT, {
      ...process.env,
      ...ports,
      COMPOSE_PROJECT_NAME: PROJECT,
    });

    expect(code).toBe(1);
    const lines = output.split('\n');
    for (const [name, port] of Object.entries(ports)) {
      const line = lines.find((text) => text.includes(`porta ${port} `));
      expect(line, name).toContain(name);
    }
    expect(output).not.toMatch(/^\s+at /m);
    const filter = `label=com.docker.compose.project=${PROJECT}`;
    const { stdout } = await run('docker', ['ps', '--all', '--quiet', '--filter', filter]);
    expect(stdout).toBe('');
  });
});
