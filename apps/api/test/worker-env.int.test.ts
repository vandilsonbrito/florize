import { afterEach, describe, expect, it } from 'vitest';
import { findFreePort } from './free-port.js';
import { killProcesses, startProcess } from './processes.js';
import { TEST_LINK_TOKEN_SECRET, TEST_PAYMENT, TEST_STORAGE } from './test-env.js';

// Nothing listens there: these processes stop, or wait for the database, before using it.
const DATABASE_URL = 'postgresql://florize_app:test@localhost:1/florize';

const EMAIL = { SMTP_URL: 'smtp://localhost:1', EMAIL_FROM: 'nao-responda@florize.local' };

describe('environment of the processes', () => {
  afterEach(() => killProcesses());

  const namesOnly = async (entry: string, env: Record<string, string>, variables: string) => {
    // The worker ignores the variables of the storage, which only the api asks for.
    const child = startProcess(entry, { DATABASE_URL, ...TEST_STORAGE, ...env });

    expect(await child.waitForExit()).toBe(1);
    expect(child.logs().map(({ msg }) => msg)).toEqual([
      `Invalid environment variables: ${variables}`,
    ]);
    expect(child.output()).not.toContain('leaked-value');
  };

  it.each(['dist/main.js', 'dist/worker.js'])(
    'TEAM-13 does not start %s without a secret of 32 characters',
    async (entry) => {
      const others = { ...EMAIL, ...TEST_PAYMENT };

      await namesOnly(entry, others, 'LINK_TOKEN_SECRET');
      await namesOnly(entry, { ...others, LINK_TOKEN_SECRET: 'leaked-value' }, 'LINK_TOKEN_SECRET');
    },
  );

  it.each(['dist/main.js', 'dist/worker.js'])(
    'CHEC-47 does not start %s without the choice of the payment provider',
    async (entry) => {
      const others = { ...EMAIL, LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET };

      await namesOnly(entry, others, 'PAYMENT_PROVIDER');
      await namesOnly(entry, { ...others, PAYMENT_PROVIDER: 'leaked-value' }, 'PAYMENT_PROVIDER');
    },
  );

  it('TEAM-13 does not start the worker without the address of the e-mail service', async () => {
    await namesOnly(
      'dist/worker.js',
      { LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET, ...TEST_PAYMENT },
      'SMTP_URL, EMAIL_FROM',
    );
  });

  it('TEAM-13 starts the api without the address of the e-mail service', async () => {
    const api = startProcess('dist/main.js', {
      DATABASE_URL,
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      ...TEST_PAYMENT,
      ...TEST_STORAGE,
      // Any free one.
      PORT: String(await findFreePort()),
    });

    await api.waitForLog('api ready');
  });
});
