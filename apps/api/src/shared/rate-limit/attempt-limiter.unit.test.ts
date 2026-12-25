import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooManyAttemptsError } from '../errors/app-errors.js';
import { AttemptLimiter } from './attempt-limiter.js';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const START = Date.UTC(2027, 4, 7, 8);
const KEY = '203.0.113.7 marina@example.com';

describe('AttemptLimiter', () => {
  let limiter: AttemptLimiter;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: START });
    limiter = new AttemptLimiter({ limit: 5, windowMs: 15 * MINUTE });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const goTo = (elapsedMs: number) => vi.setSystemTime(START + elapsedMs);

  /** An attempt with the wrong password. */
  const fail = (key = KEY) =>
    limiter.run(key, async (countAttempt) => {
      countAttempt();
      return 'wrong';
    });

  /** An attempt with the right password. */
  const succeed = (key = KEY) => limiter.run(key, async () => 'right');

  async function failTimes(times: number, key?: string) {
    for (let i = 0; i < times; i++) expect(await fail(key)).toBe('wrong');
  }

  async function readRetryAfter(attempt: Promise<unknown>): Promise<number> {
    const error: unknown = await attempt.then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(TooManyAttemptsError);
    return (error as TooManyAttemptsError).retryAfterSeconds;
  }

  it('AUTH-17 accepts the attempt after four errors and refuses the one after five', async () => {
    await failTimes(4);
    expect(await succeed()).toBe('right');
    await failTimes(1);

    const work = vi.fn(async () => 'right');
    await expect(limiter.run(KEY, work)).rejects.toBeInstanceOf(TooManyAttemptsError);
    expect(work).not.toHaveBeenCalled();
  });

  it('AUTH-17 does not count the right attempts, nor forgets the errors because of them', async () => {
    for (let i = 0; i < 10; i++) expect(await succeed()).toBe('right');
    await failTimes(4);
    expect(await succeed()).toBe('right');
    await failTimes(1);

    await readRetryAfter(succeed());
  });

  it('AUTH-17 runs only five of ten wrong attempts made at the same time', async () => {
    let runs = 0;
    let runningNow = 0;
    let mostAtOnce = 0;

    const attempts = Array.from({ length: 10 }, () =>
      limiter.run(KEY, async (countAttempt) => {
        runs += 1;
        runningNow += 1;
        mostAtOnce = Math.max(mostAtOnce, runningNow);
        await new Promise((resolve) => setTimeout(resolve, 5));
        runningNow -= 1;
        countAttempt();
        throw new Error('wrong password');
      }),
    );
    const results = await Promise.allSettled(attempts);

    expect(runs).toBe(5);
    expect(mostAtOnce).toBe(1);
    const reasons = results.map((result) => result.status === 'rejected' && result.reason);
    expect(reasons.slice(0, 5)).toEqual(Array(5).fill(new Error('wrong password')));
    for (const reason of reasons.slice(5)) expect(reason).toBeInstanceOf(TooManyAttemptsError);
  });

  it('AUTH-17 makes an attempt that arrives later wait for the ones in progress', async () => {
    const events: string[] = [];
    const attempt = (name: string) =>
      limiter.run(KEY, async () => {
        events.push(`${name} starts`);
        await new Promise((resolve) => setTimeout(resolve, 5));
        events.push(`${name} ends`);
      });

    const first = attempt('first');
    const second = attempt('second');
    await first;
    await Promise.all([second, attempt('third')]);

    expect(events).toEqual([
      'first starts',
      'first ends',
      'second starts',
      'second ends',
      'third starts',
      'third ends',
    ]);
  });

  it('AUTH-18 accepts one attempt when the oldest error completes 15 minutes, not before', async () => {
    await failTimes(1);
    goTo(10 * MINUTE);
    await failTimes(4);

    goTo(15 * MINUTE - SECOND);
    await readRetryAfter(succeed());
    goTo(15 * MINUTE);
    expect(await fail()).toBe('wrong');
    await readRetryAfter(succeed());
  });

  it('AUTH-18 does not count the refused attempts', async () => {
    await failTimes(5);
    goTo(14 * MINUTE);
    for (let i = 0; i < 10; i++) await readRetryAfter(fail());

    goTo(15 * MINUTE);
    await failTimes(5);
  });

  it('AUTH-19 tells in how many seconds the next attempt is accepted', async () => {
    await failTimes(1);
    goTo(3 * MINUTE);
    await failTimes(4);

    expect(await readRetryAfter(succeed())).toBe(12 * 60);
    goTo(15 * MINUTE - SECOND);
    expect(await readRetryAfter(succeed())).toBe(1);
    // Rounded up: a client that waits this long is never early.
    goTo(15 * MINUTE - 1);
    expect(await readRetryAfter(succeed())).toBe(1);
  });

  it('AUTH-70 keeps the keys apart, without one waiting for the other', async () => {
    await failTimes(5);
    let finish = () => {};
    const slow = limiter.run('slow', () => new Promise<void>((resolve) => (finish = resolve)));

    expect(await succeed('203.0.113.8 marina@example.com')).toBe('right');
    expect(await succeed('203.0.113.7 ana@example.com')).toBe('right');
    await readRetryAfter(succeed());

    finish();
    await slow;
  });

  it('AUTH-18 forgets the keys without a recent error', async () => {
    const countKeys = () => limiter['attempts'].size + limiter['running'].size;
    await failTimes(1, 'old');
    goTo(MINUTE);
    await failTimes(1, 'recent');
    await succeed('right');
    expect(countKeys()).toBe(2);

    goTo(15 * MINUTE);
    await succeed('right');

    expect([...limiter['attempts'].keys()]).toEqual(['recent']);
    expect(countKeys()).toBe(1);
  });

  it('TEAM-90 does not bring back forgotten errors when an attempt in progress fails', async () => {
    const limiter = new AttemptLimiter({ limit: 2, windowMs: 60_000 });
    const fail = () =>
      limiter.run('a', async (countAttempt) => {
        countAttempt();
      });
    await fail();
    let release!: () => void;
    let started!: () => void;
    const isStarted = new Promise<void>((resolve) => (started = resolve));
    const inProgress = limiter.run('a', async (countAttempt) => {
      started();
      await new Promise<void>((resolve) => (release = resolve));
      countAttempt();
    });
    await isStarted;

    limiter.forget((key) => key === 'a');
    release();
    await inProgress;

    // Only the one that was in progress counts: there is room for one more.
    await expect(fail()).resolves.toBeUndefined();
    await expect(fail()).rejects.toThrow('Too many attempts');
  });
});
