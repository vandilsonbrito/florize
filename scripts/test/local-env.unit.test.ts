import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';

describe('infra/local.env', () => {
  it('FUND-20 gives the api the application role, and the migrations another one', async () => {
    const text = await readFile(new URL('../../infra/local.env', import.meta.url), 'utf8');
    const variables = parseEnv(text);
    const roles = Object.entries(variables).map(([name, url]) => [
      name,
      new URL(url ?? '').username,
    ]);

    expect(Object.fromEntries(roles)).toEqual({
      DATABASE_URL: 'florize_app',
      MIGRATION_DATABASE_URL: 'florize_migrator',
      SHADOW_DATABASE_URL: 'florize_migrator',
    });
  });
});
