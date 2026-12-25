import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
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

/** What else must be saved together with the session, or not at all. */
export type SignInChange = (tx: Transaction, userId: string) => Promise<void>;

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

  /** `alsoDo` runs in the transaction that opens the session, only for the right password. */
  async signIn(
    { email, password, ip }: SignInAttempt,
    alsoDo?: SignInChange,
  ): Promise<{ token: string }> {
    const address = normalizeEmail(email);
    try {
      return await this.limiter.run(`${ip} ${address}`, async (countAttempt) => {
        const session = await this.openSession(address, password, alsoDo);
        if (session) return session;
        countAttempt();
        throw new UnauthenticatedError('INVALID_CREDENTIALS');
      });
    } catch (error) {
      this.recordRefusal(error);
      throw error;
    }
  }

  /** Lets the account try again from any address, as after a new password. */
  forgetErrors(email: string): void {
    const address = normalizeEmail(email);
    // The key is the address of the caller, which has no space, and then the e-mail.
    this.limiter.forget((key) => key.slice(key.indexOf(' ') + 1) === address);
  }

  private async openSession(
    email: string,
    password: string,
    alsoDo?: SignInChange,
  ): Promise<{ token: string } | null> {
    const account = await this.accounts.findCredentials(this.database, email);
    const isRight = await verifyPassword(password, account?.passwordHash ?? NO_ACCOUNT_HASH);
    return account && isRight ? this.openIfUnchanged(account, alsoDo) : null;
  }

  /** Without this second check, a password changed since the first one would still open a session. */
  private openIfUnchanged(
    account: Credentials,
    alsoDo?: SignInChange,
  ): Promise<{ token: string } | null> {
    return this.database.inTransaction(async (tx) => {
      if (!(await this.accounts.lockPassword(tx, account))) return null;
      await alsoDo?.(tx, account.id);
      return this.sessions.open(tx, account.id);
    });
  }

  private recordRefusal(error: unknown): void {
    if (error instanceof UnauthenticatedError) this.log.warn('login refused: invalid credentials');
    if (error instanceof TooManyAttemptsError) this.log.warn('login refused: too many attempts');
  }
}
