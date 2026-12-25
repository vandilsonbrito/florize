import { Body, Controller, HttpCode, Module, Post } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { startHttpApp, type TestApp } from './http-app.js';

const storeSchema = z.object({
  name: z.string({ error: 'REQUIRED' }).trim().min(1, 'REQUIRED').max(80, 'TOO_LONG'),
  email: z.string({ error: 'REQUIRED' }).trim().toLowerCase().pipe(z.email('INVALID_EMAIL')),
  minLeadHours: z.number(),
  items: z.array(z.object({ quantity: z.int().min(1, 'TOO_SMALL') })),
});

const VALID = {
  name: 'Casa das Flores',
  email: 'marina@example.com',
  minLeadHours: 2,
  items: [{ quantity: 1 }],
};

const received: unknown[] = [];

@Controller('stores')
class StoresController {
  @Post()
  @HttpCode(200)
  create(@Body({ schema: storeSchema }) body: z.infer<typeof storeSchema>) {
    received.push(body);
    return body;
  }
}

@Module({ controllers: [StoresController] })
class StoresModule {}

describe('validation of the body', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await startHttpApp(StoresModule);
  });

  afterAll(async () => {
    await api?.app.close();
  });

  const post = (body: unknown) =>
    fetch(`${api.url}/api/v1/stores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('AUTH-06 answers 422 with every invalid field and its code, without running the route', async () => {
    received.length = 0;

    const response = await post({
      name: ' ',
      email: 'marina@',
      minLeadHours: 'two',
      items: [{ quantity: 1 }, { quantity: 0 }],
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Invalid fields',
      fields: [
        { path: 'name', code: 'REQUIRED' },
        { path: 'email', code: 'INVALID_EMAIL' },
        // The schema gives this rule no code, and the text of the library stays out.
        { path: 'minLeadHours', code: 'INVALID' },
        { path: 'items.1.quantity', code: 'TOO_SMALL' },
      ],
    });
    expect(received).toEqual([]);
  });

  it('AUTH-06 answers 422 when there is no body', async () => {
    const response = await fetch(`${api.url}/api/v1/stores`, { method: 'POST' });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Invalid fields',
      fields: [{ path: '', code: 'INVALID' }],
    });
  });

  it('AUTH-35 drops a field that is not in the schema, such as the id of a store', async () => {
    const response = await post({ ...VALID, tenantId: '0197a1b2-0000-7000-8000-000000000000' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(VALID);
  });

  it('AUTH-08 gives the route the values changed by the schema', async () => {
    const response = await post({ ...VALID, email: '  Marina@Example.COM ' });

    expect(await response.json()).toEqual(VALID);
  });
});
