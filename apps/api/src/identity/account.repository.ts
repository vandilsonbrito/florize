import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

export interface NewAccount {
  name: string;
  email: string;
  passwordHash: string;
}

/** Never leaves this module. */
export interface Credentials {
  id: string;
  passwordHash: string;
}

@Injectable()
export class AccountRepository {
  create(tx: Transaction, account: NewAccount): Promise<{ id: string }> {
    return tx.client.user.create({ data: account, select: { id: true } });
  }

  async existsByEmail(tx: Transaction, email: string): Promise<boolean> {
    return (await tx.client.user.count({ where: { email } })) > 0;
  }

  async findName(tx: Transaction, userId: string): Promise<string> {
    const { name } = await tx.client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    return name;
  }

  findCredentials(tx: Transaction, email: string): Promise<Credentials | null> {
    return tx.client.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
  }

  /**
   * Tells whether the account still has this password. The lock makes a change of password in
   * progress end first, and a new one wait for this transaction.
   */
  async lockPassword(tx: Transaction, { id, passwordHash }: Credentials): Promise<boolean> {
    const rows = await tx.client.$queryRaw<unknown[]>`
      SELECT 1 FROM users
      WHERE id = ${id}::uuid AND password_hash = ${passwordHash}
      FOR SHARE`;
    return rows.length === 1;
  }
}
