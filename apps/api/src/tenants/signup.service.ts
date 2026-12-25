import { Injectable, Logger } from '@nestjs/common';
import { AccountsService, hashPassword, SessionsService } from '../identity/index.js';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
import type { SignupInput } from './store.schemas.js';
import { StoresService } from './stores.service.js';

type Signup = Omit<SignupInput, 'password'> & { passwordHash: string };

@Injectable()
export class SignupService {
  private readonly log = new Logger(SignupService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly stores: StoresService,
  ) {}

  async signUp({ password, ...input }: SignupInput): Promise<{ token: string }> {
    // Slow on purpose, so it is done before the transaction begins.
    const passwordHash = await hashPassword(password);
    try {
      const { token, ...ids } = await this.database.inTransaction((tx) =>
        this.create(tx, { ...input, passwordHash }),
      );
      this.log.log(ids, 'store created');
      return { token };
    } catch (error) {
      if (getViolatedConstraint(error)) await this.refuseIfTaken(input);
      throw error;
    }
  }

  private async create(tx: Transaction, { storeName, slug, ...account }: Signup) {
    const { id: userId } = await this.accounts.create(tx, account);
    const { id: tenantId } = await this.stores.create(tx, {
      name: storeName,
      slug,
      ownerId: userId,
    });
    const { token } = await this.sessions.open(tx, userId);
    return { token, tenantId, userId };
  }

  /** The database names only the first constraint, and the person needs to know of both. */
  private async refuseIfTaken({ slug, email }: Pick<Signup, 'slug' | 'email'>): Promise<void> {
    const [isSlugTaken, isEmailTaken] = await Promise.all([
      this.stores.isSlugTaken(slug),
      this.accounts.isEmailTaken(email),
    ]);
    const fields = [
      ...(isSlugTaken ? [{ path: 'slug', code: 'SLUG_TAKEN' }] : []),
      ...(isEmailTaken ? [{ path: 'email', code: 'EMAIL_TAKEN' }] : []),
    ];
    if (fields[0]) throw new ConflictError(fields[0].code, { fields });
  }
}
