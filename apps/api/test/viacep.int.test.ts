import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Controller, Get, Module, Param } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ViaCep } from '../src/scheduling/infrastructure/viacep.js';
import { ENV } from '../src/shared/config/env.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { loadTestEnv } from './test-env.js';

const CEP = '80420000';
const FOUND = {
  cep: '80420-000',
  logradouro: 'Rua Comendador Araújo',
  complemento: '',
  bairro: 'Centro',
  localidade: 'Curitiba',
  uf: 'PR',
};
const ADDRESS = {
  street: 'Rua Comendador Araújo',
  neighborhood: 'Centro',
  city: 'Curitiba',
  state: 'PR',
};

type Reply = (response: ServerResponse) => void;

const json =
  (body: unknown, status = 200): Reply =>
  (response) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  };

@Controller('viacep')
class ViaCepController {
  constructor(private readonly viaCep: ViaCep) {}

  @Get(':cep')
  async find(@Param('cep') cep: string) {
    return { address: await this.viaCep.find(cep) };
  }
}

describe('address read from ViaCEP', () => {
  let fake: Server;
  let api: TestApp;
  let reply: Reply;
  let received: IncomingMessage[];
  let fakeUrl: string;

  beforeAll(async () => {
    fake = createServer((request, response) => {
      received.push(request);
      reply(response);
    });
    await new Promise<void>((resolve) => fake.listen(0, '127.0.0.1', resolve));
    fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}/ws`;
    const env = loadTestEnv({ DATABASE_URL: 'postgresql://a@127.0.0.1/b', VIACEP_URL: fakeUrl });

    @Module({
      controllers: [ViaCepController],
      providers: [ViaCep, { provide: ENV, useValue: env }],
    })
    class ViaCepModule {}

    api = await startHttpApp(ViaCepModule);
  });

  beforeEach(() => {
    received = [];
    reply = json(FOUND);
    api.clearLogs();
  });

  afterEach(() => {
    fake.closeAllConnections();
  });

  afterAll(async () => {
    await api?.app.close();
    fake?.close();
  });

  async function find(): Promise<unknown> {
    const response = await fetch(`${api.url}/api/v1/viacep/${CEP}`, {
      headers: { 'X-Correlation-Id': 'lookup-1', Cookie: 'visitor=abc' },
    });
    expect(response.status).toBe(200);
    return ((await response.json()) as { address: unknown }).address;
  }

  /** The record of the failure, and proof that nothing written says which CEP it was. */
  async function failureLog() {
    const record = await api.waitForLog(({ msg }) => msg === 'address lookup failed');
    await api.waitForLog(({ msg }) => msg === 'request completed');
    expect(api.rawLogs()).not.toContain(CEP);
    expect(api.rawLogs()).not.toContain('80420-000');
    expect(api.rawLogs()).not.toContain('127.0.0.1');
    return record;
  }

  const logged = (failure: string) => ({ level: 'warn', correlationId: 'lookup-1', failure });

  it('HORA-30 sends ViaCEP the CEP and nothing of the visitor', async () => {
    await find();

    expect(received.map(({ method, url }) => `${method} ${url}`)).toEqual([`GET /ws/${CEP}/json/`]);
    expect(received[0]!.headers).not.toHaveProperty('cookie');
    expect(received[0]!.headers).not.toHaveProperty('x-correlation-id');
  });

  it('HORA-30 answers the street, the neighborhood, the city and the state', async () => {
    expect(await find()).toEqual(ADDRESS);
    expect(api.logs().map(({ msg }) => msg)).not.toContain('address lookup failed');
  });

  it('HORA-28 answers no street when ViaCEP has none', async () => {
    reply = json({ ...FOUND, logradouro: '' });

    expect(await find()).toEqual({ ...ADDRESS, street: null });
  });

  it('HORA-28 answers no neighborhood when ViaCEP has none', async () => {
    reply = json({ ...FOUND, bairro: '' });

    expect(await find()).toEqual({ ...ADDRESS, neighborhood: null });
  });

  it.each<[string, string, Reply]>([
    ['does not know the CEP', 'unknown_cep', json({ erro: 'true' })],
    ['answers an error', 'status', json(FOUND, 500)],
    ['answers a text that is not JSON', 'format', (response) => response.end('<h1>Oops</h1>')],
    ['answers JSON of another shape', 'format', json({ ...FOUND, uf: 41 })],
    ['drops the connection', 'network', (response) => response.destroy()],
  ])('HORA-27 HORA-60 answers no address when ViaCEP %s', async (_, failure, answer) => {
    reply = answer;

    expect(await find()).toBeNull();
    expect(await failureLog()).toMatchObject(logged(failure));
  });

  it.each<[string, Reply]>([
    ['says nothing', () => {}],
    ['stops in the middle of the answer', (response) => response.write('{"logradouro":')],
  ])('HORA-27 HORA-60 gives up after 3 seconds when ViaCEP %s', async (_, answer) => {
    reply = answer;
    const start = performance.now();

    expect(await find()).toBeNull();

    const elapsed = performance.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(2_900);
    expect(elapsed).toBeLessThan(4_000);
    expect(await failureLog()).toMatchObject(logged('timeout'));
  });
});
