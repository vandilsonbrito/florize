import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

export interface NewAccount {
  name: string;
  email: string;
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
}
