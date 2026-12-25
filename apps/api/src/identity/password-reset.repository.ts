import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

export interface NewPasswordReset {
  id: string;
  userId: string;
  tokenHash: Uint8Array<ArrayBuffer>;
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
}
