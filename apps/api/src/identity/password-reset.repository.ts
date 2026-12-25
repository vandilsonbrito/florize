import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

type TokenHash = Uint8Array<ArrayBuffer>;

export interface NewPasswordReset {
  id: string;
  userId: string;
  tokenHash: TokenHash;
  createdAt: Date;
  expiresAt: Date;
}

@Injectable()
export class PasswordResetRepository {
  /** An account has one link: the new one takes the place of the previous one. */
  async replace(tx: Transaction, reset: NewPasswordReset): Promise<void> {
    await tx.client.passwordResetToken.upsert({
      where: { userId: reset.userId },
      create: reset,
      update: reset,
      select: { id: true },
    });
  }

  async isValid(tx: Transaction, tokenHash: TokenHash, now: Date): Promise<boolean> {
    const where = { tokenHash, expiresAt: { gt: now } };
    return (await tx.client.passwordResetToken.count({ where })) > 0;
  }

  async findUserId(tx: Transaction, id: string, now: Date): Promise<string | null> {
    const reset = await tx.client.passwordResetToken.findUnique({
      where: { id, expiresAt: { gt: now } },
      select: { userId: true },
    });
    return reset?.userId ?? null;
  }

  /**
   * Deletes the link and tells whose it was, in one statement: of two requests with the same
   * link, only one gets the account.
   */
  async consume(tx: Transaction, tokenHash: TokenHash, now: Date): Promise<string | null> {
    const rows = await tx.client.$queryRaw<{ userId: string }[]>`
      DELETE FROM password_reset_tokens
      WHERE token_hash = ${tokenHash} AND expires_at > ${now}
      RETURNING user_id AS "userId"`;
    return rows[0]?.userId ?? null;
  }
}
