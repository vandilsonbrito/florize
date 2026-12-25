import { setTimeout as sleep } from 'node:timers/promises';
import {
  Body,
  Controller,
  Get,
  Headers,
  InternalServerErrorException,
  Logger,
  Module,
  NotFoundException,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ENV } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

const PERSONAL = {
  password: 'S3nha-secreta!',
  token: 'tok-9f8e7d6c5b4a',
  name: 'Maria Aparecida',
  email: 'maria@example.com',
  phone: '+55 11 99999-0000',
  address: 'Rua das Flores, 123',
  cardMessage: 'Feliz aniversário\nCom amor',
};
const COOKIE = 'session=cookie-1a2b3c';
const AUTHORIZATION = 'Bearer auth-4d5e6f';

// The pieces, so that a value escaped or broken into lines is found too.
const SECRETS = [
  ...Object.values(PERSONAL).flatMap((value) => value.split('\n')),
  'cookie-1a2b3c',
  'auth-4d5e6f',
  'Aparecida',
  '99999',
];

/** PostgreSQL repeats the refused value in the message of this error. */
function insertInvalidDate({ client }: DatabaseService, value: string) {
  return client.$executeRaw`INSERT INTO deliveries (date) VALUES (${value}::text::date)`;
}

@Controller('errors')
class ErrorsController {
  private readonly logger = new Logger(ErrorsController.name);

  constructor(private readonly database: DatabaseService) {}

  @Post('message')
  async message(
    @Body() body: Record<string, string>,
    @Query() query: Record<string, string>,
    @Headers() headers: Record<string, string>,
  ) {
    await sleep(5);
    const all = Object.values({ ...body, ...query, ...headers }).join('\n    at ');
    throw Object.assign(new TypeError(all, { cause: new Error(all) }), {
      code: 'E_TEST',
      detail: all,
    });
  }

  @Post('aggregate')
  aggregate(@Body() body: Record<string, string>) {
    const errors = Object.values(body).map((value) => new Error(value));
    throw new AggregateError(errors, Object.values(body).join('\n'));
  }

  @Post('text')
  text(@Body() body: Record<string, string>) {
    throw Object.values(body).join('\n');
  }

  @Post('object')
  object(@Body() body: Record<string, string>) {
    throw body;
  }

  @Post('http')
  http(@Body() body: Record<string, string>) {
    throw new InternalServerErrorException({ ...body, message: Object.values(body).join() });
  }

  @Post('logged')
  logged(@Body() body: Record<string, string>) {
    const error = new Error(Object.values(body).join('\n'));
    this.logger.error(error);
    this.logger.error(error, error.stack);
    this.logger.error('could not save', error.stack);
    this.logger.warn({ err: error, ...body });
    Logger.error(error, error.stack);
    throw error;
  }

  @Post('database')
  async invalidDate(@Body() { email }: { email: string }) {
    await insertInvalidDate(this.database, email);
  }

  @Post('streaming')
  streaming(@Body() body: Record<string, string>, @Res() response: ServerResponse) {
    response.write('partial');
    throw new Error(Object.values(body).join('\n'));
  }

  @Get('expected')
  expected() {
    throw new NotFoundException('Pedido não encontrado');
  }
}

describe('unexpected errors', () => {
  let database: TestDatabase;
  let api: TestApp;

  beforeAll(async () => {
    database = await startPostgres();
    await database.query(
      'florize_migrator',
      `CREATE TABLE deliveries (date date); GRANT INSERT ON deliveries TO florize_app`,
    );

    @Module({
      controllers: [ErrorsController],
      providers: [
        DatabaseService,
        { provide: ENV, useValue: loadTestEnv({ DATABASE_URL: database.url('florize_app') }) },
      ],
    })
    class ErrorsModule {}

    api = await startHttpApp(ErrorsModule);
  });

  beforeEach(() => api.clearLogs());

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  function post(path: string, body: string = JSON.stringify(PERSONAL), contentType?: string) {
    const query = new URLSearchParams(PERSONAL);
    return fetch(`${api.url}/api/v1/errors/${path}?${query}`, {
      method: 'POST',
      headers: {
        'Content-Type': contentType ?? 'application/json',
        'X-Correlation-Id': `error-${path}`,
        Authorization: AUTHORIZATION,
        Cookie: COOKIE,
      },
      body,
    });
  }

  function expectNoSecret(text: string) {
    for (const secret of SECRETS) expect(text).not.toContain(secret);
  }

  const PATHS = ['message', 'aggregate', 'text', 'object', 'http', 'logged', 'database'];

  it.each(PATHS)('FUND-48 answers 500 with the id and no internal detail: %s', async (path) => {
    const response = await post(path);

    expect(response.status).toBe(500);
    expect(response.headers.get('X-Correlation-Id')).toBe(`error-${path}`);
    expect(await response.json()).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      correlationId: `error-${path}`,
    });
  });

  it('FUND-48 answers with the id created by the api when none was received', async () => {
    const response = await fetch(`${api.url}/api/v1/errors/text`, { method: 'POST', body: '' });

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      correlationId: response.headers.get('X-Correlation-Id'),
    });
  });

  it.each([
    ['message', { type: 'TypeError', code: 'E_TEST' }],
    ['aggregate', { type: 'AggregateError' }],
    ['text', { type: 'string' }],
    ['object', { type: 'object' }],
    ['http', { type: 'InternalServerErrorException' }],
    ['database', { type: 'PrismaClientKnownRequestError', code: 'P2010' }],
  ])('FUND-49 records the error with the id of the response: %s', async (path, expected) => {
    const response = await post(path);
    const { correlationId } = (await response.json()) as { correlationId: string };

    const { stack, ...err } = (await api.waitForLog(({ msg }) => msg === 'unexpected error'))
      .err as Record<string, string>;
    expect(err).toEqual(expected);
    if (path === 'message') expect(stack).toMatch(/^ {4}at ErrorsController\.message \(/);
    expect(api.logs().find(({ level }) => level === 'error')).toMatchObject({
      name: 'api',
      correlationId,
    });
    expect(await api.waitForLog(({ msg }) => msg === 'request completed')).toMatchObject({
      correlationId,
      route: `/api/v1/errors/${path}`,
      statusCode: 500,
    });
  });

  it('FUND-46 is tested with a database error that does repeat the personal data', async () => {
    const failure = insertInvalidDate(api.app.get(DatabaseService), PERSONAL.email);

    await expect(failure).rejects.toThrow(PERSONAL.email);
  });

  it.each(PATHS)('FUND-46 leaves no personal data or secret in the logs: %s', async (path) => {
    await post(path);

    await api.waitForLog(({ msg }) => msg === 'request completed');
    expect(api.logs().some(({ level }) => level === 'error')).toBe(true);
    expectNoSecret(api.rawLogs());
  });

  it.each([
    ['a body that is not JSON', JSON.stringify(PERSONAL).slice(0, -1), 'application/json', 400],
    ['a body that is too large', JSON.stringify([PERSONAL, 'x'.repeat(200_000)]), undefined, 413],
    ['an unknown charset', JSON.stringify(PERSONAL), 'application/json; charset=maria', 415],
  ])('FUND-46 leaves nothing in the logs for %s', async (_case, body, contentType, status) => {
    const response = await post('message', body, contentType);

    expect(response.status).toBe(status);
    expect(await api.waitForLog(({ msg }) => msg === 'request completed')).toMatchObject({
      correlationId: 'error-message',
      statusCode: status,
    });
    expectNoSecret(api.rawLogs());
  });

  it('FUND-46 leaves nothing in the logs when the error comes after the response began', async () => {
    await expect(post('streaming').then((response) => response.text())).rejects.toThrow();

    expect(await api.waitForLog(({ level }) => level === 'error')).toMatchObject({
      correlationId: 'error-streaming',
      err: { type: 'Error' },
    });
    await api.waitForLog(({ msg }) => msg === 'request aborted');
    expectNoSecret(api.rawLogs());
  });

  it('answers an expected error with its own status, without its message or a record of an error', async () => {
    const response = await fetch(`${api.url}/api/v1/errors/expected`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ code: 'NOT_FOUND', message: 'Not found' });
    await api.waitForLog(({ msg }) => msg === 'request completed');
    expect(api.logs().filter(({ level }) => level === 'error')).toEqual([]);
  });
});
