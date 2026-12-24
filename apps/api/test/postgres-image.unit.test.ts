import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { POSTGRES_IMAGE } from './postgres.js';

it('tests with the same PostgreSQL image as the local environment', async () => {
  const compose = await readFile(new URL('../../../compose.yaml', import.meta.url), 'utf8');

  expect(compose.match(/image: postgres:\S+/g)).toEqual([`image: ${POSTGRES_IMAGE}`]);
});
