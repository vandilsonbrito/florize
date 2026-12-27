import {
  BadGatewayException,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  ServiceUnavailableException,
} from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyAttemptsError,
  UnauthenticatedError,
  UnavailableError,
  ValidationError,
} from '../src/shared/errors/app-errors.js';
import { startHttpApp, type TestApp } from './http-app.js';

const ERRORS: Record<string, () => Error> = {
  validation: () => new ValidationError([{ path: 'items.0.quantity', code: 'TOO_SMALL' }]),
  unauthenticated: () => new UnauthenticatedError(),
  'wrong-password': () => new UnauthenticatedError('INVALID_CREDENTIALS'),
  forbidden: () => new ForbiddenError(),
  'no-store': () => new ForbiddenError('NO_ACTIVE_STORE'),
  missing: () => new NotFoundError(),
  'missing-in-nest': () => new NotFoundException('Order of maria@example.com'),
  conflict: () => new ConflictError('ORDER_EXPIRED'),
  'conflict-in-field': () =>
    new ConflictError('SLUG_TAKEN', { fields: [{ path: 'slug', code: 'SLUG_TAKEN' }] }),
  'conflict-with-details': () =>
    new ConflictError('PRICES_CHANGED', { details: { totalCents: 18900 } }),
  'bad-request': () => new BadRequestError('IDEMPOTENCY_KEY_REQUIRED'),
  attempts: () => new TooManyAttemptsError(840),
  unavailable: () => new UnavailableError(),
  provider: () => new UnavailableError('PAYMENT_PROVIDER_UNAVAILABLE'),
  'bad-gateway': () => new BadGatewayException('Internal detail'),
  'unavailable-in-nest': () => new ServiceUnavailableException('Internal detail'),
};

@Controller('errors')
class ErrorsController {
  @Get(':name')
  fail(@Param('name') name: string) {
    throw ERRORS[name]?.();
  }
}

@Module({ controllers: [ErrorsController] })
class ErrorsModule {}

describe('format of the errors', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await startHttpApp(ErrorsModule);
  });

  beforeEach(() => api.clearLogs());

  afterAll(async () => {
    await api?.app.close();
  });

  const get = (path: string) =>
    fetch(`${api.url}${path}`, { headers: { 'X-Correlation-Id': 'format-1' } });

  const countErrors = async () => {
    await api.waitForLog(({ msg }) => msg === 'request completed');
    return api.logs().filter(({ level }) => level === 'error').length;
  };

  it.each([
    [
      'validation',
      422,
      {
        code: 'VALIDATION_FAILED',
        message: 'Invalid fields',
        fields: [{ path: 'items.0.quantity', code: 'TOO_SMALL' }],
      },
    ],
    ['unauthenticated', 401, { code: 'UNAUTHENTICATED', message: 'Not authenticated' }],
    ['wrong-password', 401, { code: 'INVALID_CREDENTIALS', message: 'Not authenticated' }],
    ['forbidden', 403, { code: 'FORBIDDEN', message: 'Not allowed' }],
    ['no-store', 403, { code: 'NO_ACTIVE_STORE', message: 'Not allowed' }],
    ['bad-request', 400, { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'Bad request' }],
    ['missing', 404, { code: 'NOT_FOUND', message: 'Not found' }],
    ['conflict', 409, { code: 'ORDER_EXPIRED', message: 'Conflict with the current state' }],
    [
      'conflict-in-field',
      409,
      {
        code: 'SLUG_TAKEN',
        message: 'Conflict with the current state',
        fields: [{ path: 'slug', code: 'SLUG_TAKEN' }],
      },
    ],
    [
      'conflict-with-details',
      409,
      {
        code: 'PRICES_CHANGED',
        message: 'Conflict with the current state',
        details: { totalCents: 18900 },
      },
    ],
    ['attempts', 429, { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' }],
  ])('answers with the status and the body of the error: %s', async (name, status, body) => {
    const response = await get(`/api/v1/errors/${name}`);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(body);
    expect(response.headers.get('X-Correlation-Id')).toBe('format-1');
    expect(await countErrors()).toBe(0);
  });

  it('AUTH-19 tells in how many seconds a new attempt is accepted', async () => {
    const response = await get('/api/v1/errors/attempts');

    expect(response.headers.get('Retry-After')).toBe('840');
  });

  // AUTH-36 and AUTH-42: a different body would tell that the resource exists.
  it('answers every 404 with the same body', async () => {
    const bodies = await Promise.all(
      [
        '/api/v1/errors/missing',
        '/api/v1/errors/missing-in-nest',
        '/api/v1/unknown/address',
        '/outside-the-prefix',
      ].map(async (path) => {
        const response = await get(path);
        expect(response.status, path).toBe(404);
        expect(response.headers.get('X-Correlation-Id'), path).toBe('format-1');
        return response.text();
      }),
    );

    expect(new Set(bodies)).toEqual(new Set(['{"code":"NOT_FOUND","message":"Not found"}']));
  });

  it.each([
    ['unavailable', 'SERVICE_UNAVAILABLE', 'UnavailableError'],
    ['provider', 'PAYMENT_PROVIDER_UNAVAILABLE', 'UnavailableError'],
  ])('answers 503 and records the error: %s', async (name, code, type) => {
    const response = await get(`/api/v1/errors/${name}`);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code, message: 'Service unavailable' });
    expect(await api.waitForLog(({ level }) => level === 'error')).toMatchObject({
      correlationId: 'format-1',
      err: { type, code },
    });
  });

  it.each([
    ['bad-gateway', 'BadGatewayException'],
    ['unavailable-in-nest', 'ServiceUnavailableException'],
  ])('answers 500 and records any other server error: %s', async (name, type) => {
    const response = await get(`/api/v1/errors/${name}`);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      correlationId: 'format-1',
    });
    expect(await api.waitForLog(({ level }) => level === 'error')).toMatchObject({
      correlationId: 'format-1',
      err: { type },
    });
  });
});
