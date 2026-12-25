import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../shared/database/database.service.js';
import { TooManyAttemptsError, UnauthenticatedError } from '../shared/errors/app-errors.js';
import { AttemptLimiter } from '../shared/rate-limit/attempt-limiter.js';
import { AccountRepository, type Credentials } from './account.repository.js';
import { normalizeEmail } from './normalize-email.js';
import { NO_ACCOUNT_HASH, verifyPassword } from './password-hash.js';
import { SessionsService } from './sessions.service.js';

const ERROR_LIMIT = { limit: 5, windowMs: 15 * 60 * 1_000 };

export interface SignInAttempt {
  email: string;
  password: string;
  ip: string;
}

/** No answer and no record in the log tells whether the e-mail has an account. */
@Injectable()
export class SignInService {
  private readonly log = new Logger(SignInService.name);
  private readonly limiter = new AttemptLimiter(ERROR_LIMIT);

  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountRepository,
    private readonly sessions: SessionsService,
  ) {}

  async signIn({ email, password, ip }: SignInAttempt): Promise<{ token: string }> {
    const address = normalizeEmail(email);
    try {
      return await this.limiter.run(`${ip} ${address}`, async (countAttempt) => {
        const session = await this.openSession(address, password);
        if (session) return session;
        countAttempt();
        throw new UnauthenticatedError('INVALID_CREDENTIALS');
      });
    } catch (error) {
      this.recordRefusal(error);
      throw error;
    }
  }

  private async openSession(email: string, password: string): Promise<{ token: string } | null> {
    const account = await this.accounts.findCredentials(this.database, email);
    const isRight = await verifyPassword(password, account?.passwordHash ?? NO_ACCOUNT_HASH);
    return account && isRight ? this.openIfUnchanged(account) : null;
  }

  /** Without this second check, a password changed since the first one would still open a session. */
  private openIfUnchanged(account: Credentials): Promise<{ token: string } | null> {
    return this.database.inTransaction(async (tx) => {
      const isUnchanged = await this.accounts.lockPassword(tx, account);
      return isUnchanged ? this.sessions.open(tx, account.id) : null;
    });
  }

  private recordRefusal(error: unknown): void {
    if (error instanceof UnauthenticatedError) this.log.warn('login refused: invalid credentials');
    if (error instanceof TooManyAttemptsError) this.log.warn('login refused: too many attempts');
  }
}
