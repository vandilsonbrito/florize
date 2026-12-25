import { setTimeout as sleep } from 'node:timers/promises';
import { Controller, Get, Module, Param } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getCorrelationId } from '../src/shared/logging/correlation-context.js';
import { startHttpApp, type TestApp } from './http-app.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

@Controller('correlation')
class CorrelationController {
  @Get(':delay')
  async read(@Param('delay') delay: string) {
    await sleep(Number(delay));
    return { correlationId: getCorrelationId() };
  }
}

@Module({ controllers: [CorrelationController] })
class CorrelationModule {}

describe('correlation id in context', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await startHttpApp(CorrelationModule);
  });

  afterAll(async () => {
    await api?.app.close();
  });

  const read = async (delay: number, correlationId: string) => {
    const response = await fetch(`${api.url}/api/v1/correlation/${delay}`, {
      headers: { 'X-Correlation-Id': correlationId },
    });
    return ((await response.json()) as { correlationId: string }).correlationId;
  };

  it('TEAM-12 gives the id of the request, also after a wait', async () => {
    expect(await read(10, 'request-a')).toBe('request-a');
  });

  it('TEAM-12 keeps apart the ids of requests that run at the same time', async () => {
    const numbers = Array.from({ length: 30 }, (_, index) => index);

    // The first requests to arrive are the last to finish.
    const ids = await Promise.all(
      numbers.map((number) => read(90 - number * 3, `request-${number}`)),
    );

    expect(ids).toEqual(numbers.map((number) => `request-${number}`));
  });

  it('TEAM-12 creates an id outside a request', () => {
    expect(getCorrelationId()).toMatch(UUID);
    expect(getCorrelationId()).not.toBe(getCorrelationId());
  });
});
