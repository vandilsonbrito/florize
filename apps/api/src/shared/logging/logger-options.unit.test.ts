import { pino } from 'pino';
import { describe, expect, it } from 'vitest';
import { createLoggerOptions, type ProcessName } from './logger-options.js';

function capture(processName: ProcessName) {
  const lines: string[] = [];
  const logger = pino(createLoggerOptions(processName), { write: (line) => lines.push(line) });
  const records = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  return { logger, lines, records };
}

describe('createLoggerOptions', () => {
  it.each(['api', 'worker'] as const)(
    'FUND-40 writes the UTC time, the level, the process name and the message of the %s',
    (processName) => {
      const { logger, records } = capture(processName);
      const before = Date.now();

      logger.info('started');

      const [record] = records();
      expect(record).toEqual({
        time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
        level: 'info',
        name: processName,
        msg: 'started',
      });
      const time = Date.parse(String(record?.time));
      expect(time).toBeGreaterThanOrEqual(before);
      expect(time).toBeLessThanOrEqual(Date.now());
    },
  );

  it('FUND-40 writes each record as exactly one line, even when the message has several', () => {
    const { logger, lines, records } = capture('api');

    logger.info('first\nsecond');
    logger.error('third');

    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toMatch(/^[^\n]+\n$/);
    expect(records().map(({ level, msg }) => ({ level, msg }))).toEqual([
      { level: 'info', msg: 'first\nsecond' },
      { level: 'error', msg: 'third' },
    ]);
  });

  it('FUND-40 gives a message to a record written without one', () => {
    const { logger, records } = capture('api');

    logger.info({ context: 'Test' });

    expect(records()[0]?.msg).toBe('no message');
  });

  it('keeps the class that wrote the record', () => {
    const { logger, records } = capture('api');

    logger.info({ context: 'RoutesResolver' }, 'mapped');

    expect(records()[0]).toMatchObject({ context: 'RoutesResolver', msg: 'mapped' });
  });

  it('PROD-65 keeps the ids of a product and of a photo, and no other text in their place', () => {
    const ids = {
      productId: '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2d',
      photoId: '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2e',
    };
    const { logger, records } = capture('api');

    logger.info(ids, 'product created');
    logger.info({ productId: 'Buquê da Maria', photoId: 'https://storage.test/x' }, 'x');

    expect(records()[0]).toMatchObject(ids);
    expect(records()[1]).not.toHaveProperty('productId');
    expect(records()[1]).not.toHaveProperty('photoId');
  });

  it('AUTH-57 keeps the ids of the store and of the person', () => {
    const ids = {
      tenantId: '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b',
      userId: '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2c',
    };
    const { logger, records } = capture('api');

    logger.info(ids, 'store created');

    expect(records()[0]).toMatchObject({ ...ids, msg: 'store created' });
  });

  it.each([
    ['an e-mail', 'maria@example.com'],
    ['an id followed by something else', '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b maria'],
    ['an id with a line below it', '0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b\nmaria'],
    ['a number', 5511999990000],
    ['an object', { email: 'maria@example.com' }],
    ['a list', ['0197a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b']],
  ])('AUTH-58 drops from the fields of the ids %s', (_case, value) => {
    const { logger, records } = capture('api');

    logger.info({ tenantId: value, userId: value }, 'saved');

    const [record] = records();
    expect(record).toMatchObject({ msg: 'saved' });
    expect(record).not.toHaveProperty('tenantId');
    expect(record).not.toHaveProperty('userId');
  });

  it.each<[string, unknown[]]>([
    ['a field that is not allowed', [{ email: 'secret-value' }, 'saved']],
    ['a nested field', [{ user: { email: 'secret-value' } }, 'saved']],
    ['a context that is not a class name', [{ context: 'Error: secret-value\n    at x' }, 'saved']],
    ['a context that is an object', [{ context: { email: 'secret-value' } }, 'saved']],
    ['a field that replaces the message', [{ msg: 'secret-value' }, 'saved']],
    ['an extra argument', ['saved', { email: 'secret-value' }]],
    ['an interpolated argument', ['saved %s %o', 'secret-value', { email: 'secret-value' }]],
    ['the message of an error', [new Error('secret-value')]],
    ['the message of an error field', [{ err: new Error('secret-value') }]],
  ])('FUND-46 drops %s', (_case, args) => {
    const { logger, lines } = capture('api');

    Reflect.apply(logger.error, logger, args);

    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain('secret-value');
  });
});
