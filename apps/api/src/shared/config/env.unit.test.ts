import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { InvalidEnvError, loadEnv } from './env.js';

const DATABASE_URL = 'postgresql://florize_app:s3cret@localhost:5440/florize';

function catchInvalidEnv(source: NodeJS.ProcessEnv): InvalidEnvError {
  try {
    loadEnv(source);
  } catch (error) {
    if (error instanceof InvalidEnvError) return error;
    throw error;
  }
  throw new Error('loadEnv accepted an invalid environment');
}

describe('loadEnv', () => {
  it('FUND-131 returns only the typed variables when they are valid', () => {
    expect(loadEnv({ DATABASE_URL, PORT: '4000', UNRELATED: 'x' })).toEqual({
      DATABASE_URL,
      PORT: 4000,
    });
  });

  it('FUND-131 accepts other settings in the address of the database', () => {
    const url = `${DATABASE_URL}?sslmode=require&application_name=florize`;

    expect(loadEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it('FUND-131 uses port 3001 when PORT is not set', () => {
    expect(loadEnv({ DATABASE_URL }).PORT).toBe(3001);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('FUND-131 names DATABASE_URL when it is %s', (_case, value) => {
    const error = catchInvalidEnv({ DATABASE_URL: value });

    expect(error.variables).toEqual(['DATABASE_URL']);
    expect(error.message).toBe('Invalid environment variables: DATABASE_URL');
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
