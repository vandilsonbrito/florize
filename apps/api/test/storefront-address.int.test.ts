import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AreasApi } from './areas-api.js';

// Inside the area of Batel that the tests register.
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
const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

describe('address of a CEP at the storefront', () => {
  let viaCep: Server;
  let areas: AreasApi;
  let reply: (response: ServerResponse) => unknown;
  let received: string[];

  const answerWith =
    (body: unknown, status = 200) =>
    (response: ServerResponse) =>
      response.writeHead(status).end(JSON.stringify(body));

  beforeAll(async () => {
    viaCep = createServer((request, response) => {
      received.push(request.url!);
      void reply(response);
    });
    await new Promise<void>((resolve) => viaCep.listen(0, '127.0.0.1', resolve));
    const { port } = viaCep.address() as AddressInfo;
    areas = await AreasApi.start({ VIACEP_URL: `http://127.0.0.1:${port}/ws` });
  });

  beforeEach(async () => {
    received = [];
    reply = answerWith(FOUND);
    await areas.reset();
    await areas.setStore({ isPublished: true });
    await areas.addArea();
  });

  afterEach(() => {
    viaCep.closeAllConnections();
  });

  afterAll(async () => {
    await areas?.api.stop();
    viaCep?.close();
  });

  /** As a visitor, with no account. */
  const ask = (query = `cep=${CEP}`, slug = 'loja-a') =>
    areas.api.send('GET', `/stores/${slug}/address?${query}`);

  it('HORA-30 asks ViaCEP from the api, with the CEP, and answers the address', async () => {
    const answer = await ask();

    expect(answer).toMatchObject({ status: 200, body: { address: ADDRESS } });
    expect(received).toEqual([`/ws/${CEP}/json/`]);
  });

  it('HORA-30 sends ViaCEP only the numbers of a CEP written with a hyphen', async () => {
    expect((await ask('cep=80420-000')).body).toEqual({ address: ADDRESS });
    expect(received).toEqual([`/ws/${CEP}/json/`]);
  });

  it('HORA-29 keeps the area and its fee when ViaCEP answers another city', async () => {
    reply = answerWith({ ...FOUND, localidade: 'Londrina' });

    expect((await ask()).body).toEqual({ address: { ...ADDRESS, city: 'Londrina' } });
    expect((await areas.ask(CEP)).body).toMatchObject({ isServed: true, feeCents: 1800 });
  });

  it('HORA-29 keeps the area and its fee for a CEP that ViaCEP does not know', async () => {
    reply = answerWith({ erro: 'true' });

    expect((await ask()).body).toEqual({ address: null });
    expect((await areas.ask(CEP)).body).toMatchObject({ isServed: true, feeCents: 1800 });
  });

  it.each([
    ['outside every area', () => Promise.resolve('01001000')],
    [
      'of an area that is off',
      async () => {
        await areas.addArea({ cepStart: 1001000, cepEnd: 1001999, isActive: false });
        return '01001000';
      },
    ],
    [
      'of the area of another store',
      async () => {
        await areas.addArea({ cepStart: 1001000, cepEnd: 1001999 }, areas.stores.b);
        return '01001000';
      },
    ],
  ])('HORA-29 HORA-30 does not send ViaCEP a CEP %s', async (_, prepare) => {
    const cep = await prepare();

    expect(await ask(`cep=${cep}`)).toMatchObject({ status: 200, body: { address: null } });
    expect(received).toEqual([]);
  });

  it.each([
    '',
    'cep=',
    'cep=8042000',
    'cep=804200000',
    'cep=8042-0000',
    'cep=8042000a',
    `cep=${CEP}&cep=${CEP}`,
  ])('HORA-52 refuses "%s" without calling ViaCEP', async (query) => {
    const answer = await ask(query);

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: [{ path: 'cep' }] });
    expect(received).toEqual([]);
  });

  it.each(['nao-existe', 'loja-b'])(
    'HORA-54 answers 404 for %s, without calling ViaCEP',
    async (slug) => {
      await areas.addArea({}, areas.stores.b);

      expect(await ask(`cep=${CEP}`, slug)).toMatchObject({ status: 404, body: NOT_FOUND });
      expect(received).toEqual([]);
    },
  );

  it('HORA-27 holds no transaction of the database while ViaCEP answers', async () => {
    let open: unknown[] | undefined;
    reply = async (response) => {
      open = await areas.api.database.queryAsSuperuser(
        `SELECT state FROM pg_stat_activity
         WHERE usename = 'florize_app' AND xact_start IS NOT NULL`,
      );
      answerWith(FOUND)(response);
    };

    expect((await ask()).body).toEqual({ address: ADDRESS });
    expect(open).toEqual([]);
  });

  it('HORA-27 HORA-60 answers no address when ViaCEP fails, and logs it without the CEP', async () => {
    reply = answerWith(FOUND, 500);

    const answer = await ask();

    expect(answer).toMatchObject({ status: 200, body: { address: null } });
    const { app } = areas.api;
    const record = await app.waitForLog(({ msg }) => msg === 'address lookup failed');
    const request = await app.waitForLog(({ msg }) => msg === 'request completed');
    expect(record).toMatchObject({ failure: 'status', correlationId: request.correlationId });
    expect(record.correlationId).toEqual(expect.any(String));
    expect(app.rawLogs()).not.toContain(CEP);
  });
});
