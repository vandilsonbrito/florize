import { expect, it } from 'vitest';
import { GET } from './route';

it('answers 200 without calling any other service', async () => {
  const response = GET();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});
