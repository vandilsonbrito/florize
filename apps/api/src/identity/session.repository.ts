import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

type TokenHash = Buffer<ArrayBuffer>;

interface NewSession {
  userId: string;
  tokenHash: TokenHash;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

interface OpenSession {
  id: string;
  lastUsedAt: Date;
  user: { id: string; name: string };
}

@Injectable()
export class SessionRepository {
  async create(tx: Transaction, session: NewSession): Promise<void> {
    await tx.client.session.create({ data: session, select: { id: true } });
  }

  /** Only a session that has not expired and was used after `usedAfter`. */
  findOpen(
    tx: Transaction,
    tokenHash: TokenHash,
    { now, usedAfter }: { now: Date; usedAfter: Date },
  ): Promise<OpenSession | null> {
    return tx.client.session.findFirst({
      where: { tokenHash, expiresAt: { gt: now }, lastUsedAt: { gt: usedAfter } },
      select: { id: true, lastUsedAt: true, user: { select: { id: true, name: true } } },
    });
  }

  /** Two requests may ask for it together. The condition makes only the first one write. */
  async updateLastUse(
    tx: Transaction,
    id: string,
    { now, usedUntil }: { now: Date; usedUntil: Date },
  ): Promise<void> {
    await tx.client.session.updateMany({
      where: { id, lastUsedAt: { lte: usedUntil } },
      data: { lastUsedAt: now },
    });
  }

  async deleteByUser(tx: Transaction, userId: string): Promise<void> {
    await tx.client.session.deleteMany({ where: { userId } });
  }

  async delete(tx: Transaction, tokenHash: TokenHash): Promise<void> {
    await tx.client.session.deleteMany({ where: { tokenHash } });
  }
}
