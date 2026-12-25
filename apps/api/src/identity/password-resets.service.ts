import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../shared/config/env.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { NotFoundError } from '../shared/errors/app-errors.js';
import { createLinkToken, hashLinkToken } from '../shared/links/link-token.js';
import { OutboxService } from '../shared/outbox/outbox.service.js';
import { AttemptLimiter } from '../shared/rate-limit/attempt-limiter.js';
import { AccountsService } from './accounts.service.js';
import { normalizeEmail } from './normalize-email.js';
import { hashPassword } from './password-hash.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { SessionsService } from './sessions.service.js';
import { SignInService } from './sign-in.service.js';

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
    private readonly sessions: SessionsService,
    private readonly signIn: SignInService,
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

  isValid(token: string): Promise<boolean> {
    return this.resets.isValid(this.database, hashLinkToken(token), new Date());
  }

  /** Who receives the e-mail of a link, or `null` if the link no longer works. */
  async findEmail(id: string): Promise<{ name: string; email: string } | null> {
    const userId = await this.resets.findUserId(this.database, id, new Date());
    if (!userId) return null;
    const [contact] = await this.accounts.findContacts([userId]);
    return contact ? { name: contact.name, email: contact.email } : null;
  }

  /** Changes the password, uses the link and ends every session of the account. */
  async changePassword(token: string, password: string): Promise<void> {
    // Spares the slow hash for a link that is already dead.
    if (!(await this.isValid(token))) throw new NotFoundError();
    const passwordHash = await hashPassword(password);
    const changedUserId = await this.database.inTransaction(async (tx) => {
      const userId = await this.resets.consume(tx, hashLinkToken(token), new Date());
      if (!userId) throw new NotFoundError();
      await this.accounts.changePassword(tx, userId, passwordHash);
      // After the password: a session opened meanwhile is already visible here.
      await this.sessions.closeAll(tx, userId);
      return userId;
    });
    // Only once the new password is saved: the errors were about the old one.
    const [contact] = await this.accounts.findContacts([changedUserId]);
    this.signIn.forgetErrors(contact!.email);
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
