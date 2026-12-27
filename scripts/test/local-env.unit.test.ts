import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';

describe('infra/local.env', () => {
  it('FUND-20 gives the api the application role, and the migrations another one', async () => {
    const text = await readFile(new URL('../../infra/local.env', import.meta.url), 'utf8');
    // The other variables are not addresses of the database.
    const { LINK_TOKEN_SECRET, PAYMENT_PROVIDER, SMTP_URL, EMAIL_FROM, ...others } = parseEnv(text);
    const isStorage = ([name]: [string, unknown]) => /^(S3|AWS)_/.test(name);
    const storage = Object.fromEntries(Object.entries(others).filter(isStorage));
    const databases = Object.fromEntries(
      Object.entries(others).filter((entry) => !isStorage(entry)),
    );
    expect(storage).toEqual({
      S3_BUCKET: 'florize-photos',
      S3_REGION: 'us-east-1',
      S3_ENDPOINT: 'http://127.0.0.1:8333',
      S3_PUBLIC_ENDPOINT: 'http://127.0.0.1:8333',
      AWS_ACCESS_KEY_ID: 'local-only-access-key',
      AWS_SECRET_ACCESS_KEY: 'local-only-secret-key',
    });
    expect(PAYMENT_PROVIDER).toBe('simulated');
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
