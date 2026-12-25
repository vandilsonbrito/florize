import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';

describe('infra/local.env', () => {
  it('FUND-20 gives the api the application role, and the migrations another one', async () => {
    const text = await readFile(new URL('../../infra/local.env', import.meta.url), 'utf8');
    // The other variables are not addresses of the database.
    const { LINK_TOKEN_SECRET, SMTP_URL, EMAIL_FROM, ...databases } = parseEnv(text);
    expect(LINK_TOKEN_SECRET).toMatch(/^local-only-.{21,}$/);
    expect([SMTP_URL, EMAIL_FROM]).toEqual(['smtp://127.0.0.1:1025', 'nao-responda@florize.local']);
    const roles = Object.entries(databases).map(([name, url]) => [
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
