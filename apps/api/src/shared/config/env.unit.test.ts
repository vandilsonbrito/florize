import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { InvalidEnvError, loadEnv } from './env.js';

const DATABASE_URL = 'postgresql://florize_app:s3cret@localhost:5440/florize';
const LINK_TOKEN_SECRET = 'test-only-fake-link-token-secret';
const STORAGE = { S3_BUCKET: 'florize-photos', S3_REGION: 'us-east-1' };
// What every environment needs, besides what each test looks at.
const load = (source: NodeJS.ProcessEnv) =>
  loadEnv({ LINK_TOKEN_SECRET, PAYMENT_PROVIDER: 'simulated', ...STORAGE, ...source });

function catchInvalidEnv(source: NodeJS.ProcessEnv): InvalidEnvError {
  try {
    load(source);
  } catch (error) {
    if (error instanceof InvalidEnvError) return error;
    throw error;
  }
  throw new Error('loadEnv accepted an invalid environment');
}

describe('loadEnv', () => {
  it('FUND-131 returns only the typed variables when they are valid', () => {
    expect(load({ DATABASE_URL, PORT: '4000', UNRELATED: 'x' })).toEqual({
      DATABASE_URL,
      LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...STORAGE,
      PORT: 4000,
      LISTEN_ADDRESS: '127.0.0.1',
      WEB_ORIGIN: ['http://localhost:3000', 'http://127.0.0.1:3000'],
      VIACEP_URL: 'https://viacep.com.br/ws',
    });
  });

  it('AUTH-32 reads every address of the web, in the order given', () => {
    const WEB_ORIGIN = 'https://florize.example,http://localhost:4000';

    expect(load({ DATABASE_URL, WEB_ORIGIN }).WEB_ORIGIN).toEqual([
      'https://florize.example',
      'http://localhost:4000',
    ]);
  });

  it('FUND-131 accepts other settings in the address of the database', () => {
    const url = `${DATABASE_URL}?sslmode=require&application_name=florize`;

    expect(load({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it('FUND-131 uses port 3001 when PORT is not set', () => {
    expect(load({ DATABASE_URL }).PORT).toBe(3001);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('FUND-131 names DATABASE_URL when it is %s', (_case, value) => {
    const error = catchInvalidEnv({ DATABASE_URL: value });

    expect(error.variables).toEqual(['DATABASE_URL']);
    expect(error.message).toBe('Invalid environment variables: DATABASE_URL');
  });

  it('FUND-131 names WEB_ORIGIN when it is empty', () => {
    expect(catchInvalidEnv({ DATABASE_URL, WEB_ORIGIN: '' }).variables).toEqual(['WEB_ORIGIN']);
  });

  it.each([
    ['is not a URL', 'DATABASE_URL', 'leaked-value'],
    ['is not a PostgreSQL URL', 'DATABASE_URL', 'https://leaked-value.test'],
    ['has no server and no database', 'DATABASE_URL', 'postgresql://'],
    ['has no server', 'DATABASE_URL', 'postgresql:leaked-value'],
    ['has no server but a user', 'DATABASE_URL', 'postgresql://leaked:value@/florize'],
    ['has no database', 'DATABASE_URL', 'postgresql://leaked:value@localhost:5440'],
    ['has an empty database', 'DATABASE_URL', 'postgresql://leaked:value@localhost:5440/'],
    // They would replace the ones of the application, which set the time zone.
    ['has options', 'DATABASE_URL', `${DATABASE_URL}?options=-c%20statement_timeout%3D5000`],
    ['has empty options', 'DATABASE_URL', `${DATABASE_URL}?application_name=x&options`],
    ['is not a number', 'PORT', 'leaked-value'],
    ['is not a whole number', 'PORT', '3001.5'],
    ['is below the valid range', 'PORT', '0'],
    ['is above the valid range', 'PORT', '65536'],
    ['is not an IP address', 'LISTEN_ADDRESS', 'leaked-value'],
    ['is not an address', 'WEB_ORIGIN', 'leaked-value'],
    ['is not an address of the web', 'WEB_ORIGIN', 'ftp://leaked-value.test'],
    ['has a path', 'WEB_ORIGIN', 'https://leaked-value.test/entrar'],
    ['ends with a slash', 'WEB_ORIGIN', 'https://leaked-value.test/'],
    ['has one bad address', 'WEB_ORIGIN', 'http://localhost:3000,https://leaked-value.test/'],
  ])('FUND-131 names the variable that %s, without its value: %s=%s', (_case, name, value) => {
    const error = catchInvalidEnv({ DATABASE_URL, [name]: value });

    expect(error.message).toBe(`Invalid environment variables: ${name}`);
    // What a process prints when it dies from an uncaught error, minus the stack locations.
    const printed = inspect({ ...error, message: error.message, cause: error.cause });
    expect(printed).not.toContain(value);
  });

  it('FUND-131 names every invalid variable at once', () => {
    expect(catchInvalidEnv({ PORT: 'abc' }).variables).toEqual(['DATABASE_URL', 'PORT']);
  });
});

describe('loadEnv, photo storage', () => {
  it.each(['S3_BUCKET', 'S3_REGION'])('PROD-27 names %s when it is missing or empty', (name) => {
    for (const value of [undefined, '']) {
      const error = catchInvalidEnv({ DATABASE_URL, [name]: value });

      expect(error.message).toBe(`Invalid environment variables: ${name}`);
    }
  });

  it('PROD-27 reads the two addresses of a storage of our own', () => {
    const addresses = {
      S3_ENDPOINT: 'http://seaweedfs:8333',
      S3_PUBLIC_ENDPOINT: 'http://127.0.0.1:8333',
    };

    expect(load({ DATABASE_URL, ...addresses })).toMatchObject(addresses);
  });

  it.each(['S3_ENDPOINT', 'S3_PUBLIC_ENDPOINT'])(
    'PROD-27 names %s when it is not an address of the web, without its value',
    (name) => {
      for (const value of ['', 'leaked-value', 's3://leaked-value']) {
        const error = catchInvalidEnv({ DATABASE_URL, [name]: value });

        expect(error.message).toBe(`Invalid environment variables: ${name}`);
      }
    },
  );
});
