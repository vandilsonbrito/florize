import { Injectable } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { AccountRepository, type NewAccount } from './account.repository.js';
import { normalizeEmail } from './normalize-email.js';

@Injectable()
export class AccountsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountRepository,
  ) {}

  /**
   * Takes the result of `hashPassword`, and not the password: hashing is slow on purpose, and must
   * be done before the transaction begins.
   */
  create(tx: Transaction, { name, email, passwordHash }: NewAccount): Promise<{ id: string }> {
    return this.accounts.create(tx, { name, email: normalizeEmail(email), passwordHash });
  }

  isEmailTaken(email: string): Promise<boolean> {
    return this.accounts.existsByEmail(this.database, normalizeEmail(email));
  }

  findName(userId: string): Promise<string> {
    return this.accounts.findName(this.database, userId);
  }
}
