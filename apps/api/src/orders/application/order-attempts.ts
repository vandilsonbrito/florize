import { Injectable } from '@nestjs/common';
import { AttemptLimiter } from '../../shared/rate-limit/attempt-limiter.js';

const PURCHASE_LIMIT = { limit: 10, windowMs: 60 * 60 * 1_000 };

/** The purchases of each address in the last hour, of every store together. */
@Injectable()
export class OrderAttempts {
  private readonly limiter = new AttemptLimiter(PURCHASE_LIMIT);

  /** Refuses the address past the limit. The work tells when the purchase counts. */
  run<T>(ip: string, work: (countAttempt: () => void) => Promise<T>): Promise<T> {
    return this.limiter.run(ip, work);
  }

  /** For the refusals that come before the purchase is understood: they count too. */
  async countRefusal<T>(ip: string, read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      return this.run(ip, (countAttempt) => {
        countAttempt();
        return Promise.reject(error);
      });
    }
  }
}
