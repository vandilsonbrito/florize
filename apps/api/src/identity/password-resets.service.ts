import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../shared/config/env.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { createLinkToken, hashLinkToken } from '../shared/links/link-token.js';
import { OutboxService } from '../shared/outbox/outbox.service.js';
import { AttemptLimiter } from '../shared/rate-limit/attempt-limiter.js';
import { AccountsService } from './accounts.service.js';
import { normalizeEmail } from './normalize-email.js';
import { PasswordResetRepository } from './password-reset.repository.js';

const REQUEST_LIMIT = { limit: 5, windowMs: 60 * 60 * 1_000 };
const LINK_LIFETIME_MS = 60 * 60 * 1_000;

@Injectable()
export class PasswordResetsService {
  private readonly limiter = new AttemptLimiter(REQUEST_LIMIT);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
    private readonly resets: PasswordResetRepository,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * Answers the same with and without an account. Every request counts, so that the limit does
   * not tell them apart either.
   */
  request({ email, ip }: { email: string; ip: string }): Promise<void> {
    const address = normalizeEmail(email);
    return this.limiter.run(`${ip} ${address}`, async (countAttempt) => {
      countAttempt();
      const userId = await this.accounts.findIdByEmail(address);
      if (userId) await this.createLink(userId);
    });
  }

  private createLink(userId: string): Promise<void> {
    // Chosen here because the hash depends on it, and both are saved together.
    const id = randomUUID();
    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'password_reset', id);
    const now = new Date();
    return this.database.inTransaction(async (tx) => {
      await this.resets.replace(tx, {
        id,
        userId,
        tokenHash: hashLinkToken(token),
        createdAt: now,
        expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS),
      });
      await this.outbox.add(tx, { type: 'password_reset.email', recordId: id });
    });
  }
}
