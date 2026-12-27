import { describe, expect, it } from 'vitest';
import { InvalidEnvError, loadEnv, loadWorkerEnv } from './env.js';

const SECRET = 'test-only-fake-link-token-secret';
const DATABASE_URL = 'postgresql://florize_app:s3cret@localhost:5440/florize';
const BASE = { DATABASE_URL, LINK_TOKEN_SECRET: SECRET, PAYMENT_PROVIDER: 'simulated' };
const API = { ...BASE, S3_BUCKET: 'florize-photos', S3_REGION: 'us-east-1' };
const WORKER = {
  ...BASE,
  SMTP_URL: 'smtp://mailpit:1025',
  EMAIL_FROM: 'nao-responda@florize.local',
};

function refusedVariables(load: () => unknown): string[] {
  try {
    load();
  } catch (error) {
    if (error instanceof InvalidEnvError) return error.variables;
    throw error;
  }
  throw new Error('the environment was accepted');
}

describe('environment of the links, the e-mails and the outbox', () => {
  it('TEAM-13 starts the api without the variables of the e-mails', () => {
    expect(loadEnv(API)).not.toHaveProperty('SMTP_URL');
  });

  it('PROD-27 starts the worker without the variables of the storage, and keeps none', () => {
    const env = loadWorkerEnv({ ...WORKER, S3_BUCKET: 'florize-photos', S3_REGION: 'us-east-1' });

    expect(() => loadWorkerEnv(WORKER)).not.toThrow();
    expect(Object.keys(env).filter((name) => name.startsWith('S3_'))).toEqual([]);
  });

  it.each([
    ['the api', loadEnv, API],
    ['the worker', loadWorkerEnv, WORKER],
  ])('TEAM-13 asks %s for a secret of 32 characters or more', (_name, load, valid) => {
    expect(() => load({ ...valid, LINK_TOKEN_SECRET: 'a'.repeat(32) })).not.toThrow();

    for (const LINK_TOKEN_SECRET of [undefined, '', 'a'.repeat(31)]) {
      expect(refusedVariables(() => load({ ...valid, LINK_TOKEN_SECRET }))).toEqual([
        'LINK_TOKEN_SECRET',
      ]);
    }
  });

  it.each([
    ['the api', loadEnv, API],
    ['the worker', loadWorkerEnv, WORKER],
  ])('CHEC-47 asks %s which payment provider to use', (_name, load, valid) => {
    expect(load(valid).PAYMENT_PROVIDER).toBe('simulated');

    for (const PAYMENT_PROVIDER of [undefined, '', 'asaas', 'Simulated']) {
      expect(refusedVariables(() => load({ ...valid, PAYMENT_PROVIDER }))).toEqual([
        'PAYMENT_PROVIDER',
      ]);
    }
  });

  it('TEAM-13 gives the worker the defaults of the outbox', () => {
    expect(loadWorkerEnv(WORKER)).toMatchObject({
      SMTP_URL: WORKER.SMTP_URL,
      EMAIL_FROM: WORKER.EMAIL_FROM,
      OUTBOX_MAX_ATTEMPTS: 10,
      OUTBOX_RETRY_BASE_SECONDS: 30,
    });
    expect(
      loadWorkerEnv({ ...WORKER, OUTBOX_MAX_ATTEMPTS: '3', OUTBOX_RETRY_BASE_SECONDS: '0.5' }),
    ).toMatchObject({ OUTBOX_MAX_ATTEMPTS: 3, OUTBOX_RETRY_BASE_SECONDS: 0.5 });
  });

  it.each([
    ['SMTP_URL', undefined],
    ['SMTP_URL', 'https://leaked-value.test'],
    ['SMTP_URL', 'leaked-value'],
    ['EMAIL_FROM', undefined],
    ['EMAIL_FROM', 'leaked-value'],
    ['OUTBOX_MAX_ATTEMPTS', '0'],
    ['OUTBOX_MAX_ATTEMPTS', '1.5'],
    ['OUTBOX_RETRY_BASE_SECONDS', '0'],
    ['OUTBOX_RETRY_BASE_SECONDS', 'leaked-value'],
  ])('TEAM-13 makes the worker name %s when it is %s', (name, value) => {
    expect(refusedVariables(() => loadWorkerEnv({ ...WORKER, [name]: value }))).toEqual([name]);
  });
});
