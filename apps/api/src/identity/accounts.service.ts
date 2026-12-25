import { Injectable } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { AccountRepository, type Contact, type NewAccount } from './account.repository.js';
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

  /** Takes the result of `hashPassword`, as `create` does. Gives the e-mail of the account. */
  changePassword(tx: Transaction, userId: string, passwordHash: string): Promise<string> {
    return this.accounts.updatePassword(tx, userId, passwordHash);
  }

  isEmailTaken(email: string): Promise<boolean> {
    return this.accounts.existsByEmail(this.database, normalizeEmail(email));
  }

  findIdByEmail(email: string): Promise<string | null> {
    return this.accounts.findId(this.database, normalizeEmail(email));
  }

  /** All of them in one query, for a list such as the team. */
  findContacts(userIds: string[]): Promise<Contact[]> {
    return this.accounts.findContacts(this.database, userIds);
  }

  findName(userId: string): Promise<string> {
    return this.accounts.findName(this.database, userId);
  }
}
