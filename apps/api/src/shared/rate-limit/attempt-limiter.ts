import { TooManyAttemptsError } from '../errors/app-errors.js';

const CLEANUP_INTERVAL_MS = 60_000;

/**
 * Refuses the attempts of a key after too many errors in the last minutes. It counts in memory,
 * which is enough while there is a single api.
 */
export class AttemptLimiter {
  /** When each counted attempt of a key happened, from the oldest to the newest. */
  private readonly attempts = new Map<string, number[]>();
  /** The last attempt of each key that has not finished. */
  private readonly running = new Map<string, Promise<unknown>>();
  private lastCleanup = 0;

  constructor(private readonly options: { limit: number; windowMs: number }) {}

  /**
   * Runs the work, which calls `countAttempt` when the attempt is an error. The attempts of a key
   * run one at a time: together, they would all start before the first error was counted.
   */
  async run<T>(key: string, work: (countAttempt: () => void) => Promise<T>): Promise<T> {
    const previous = this.running.get(key);
    const attempt = Promise.allSettled([previous]).then(() => this.runIfAllowed(key, work));
    this.running.set(key, attempt);
    try {
      return await attempt;
    } finally {
      if (this.running.get(key) === attempt) this.running.delete(key);
    }
  }

  private runIfAllowed<T>(key: string, work: (countAttempt: () => void) => Promise<T>): Promise<T> {
    this.forgetOldKeys();
    const { limit, windowMs } = this.options;
    const recent = this.findRecent(key);
    const [oldest] = recent;
    if (oldest !== undefined && recent.length >= limit) {
      throw new TooManyAttemptsError(Math.ceil((oldest + windowMs - Date.now()) / 1_000));
    }
    // Read again when counting: the errors may have been forgotten during the work.
    return work(() => this.attempts.set(key, [...this.findRecent(key), Date.now()]));
  }

  /** Forgets the errors of the keys that match. */
  forget(matches: (key: string) => boolean): void {
    for (const key of this.attempts.keys()) {
      if (matches(key)) this.attempts.delete(key);
    }
  }

  private findRecent(key: string): number[] {
    const windowStart = Date.now() - this.options.windowMs;
    return (this.attempts.get(key) ?? []).filter((time) => time > windowStart);
  }

  private forgetOldKeys(): void {
    if (Date.now() - this.lastCleanup < CLEANUP_INTERVAL_MS) return;
    this.lastCleanup = Date.now();
    for (const key of this.attempts.keys()) {
      if (this.findRecent(key).length === 0) this.attempts.delete(key);
    }
  }
}
