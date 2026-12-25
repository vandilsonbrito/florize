import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { SessionRepository } from './session.repository.js';

const HOUR_MS = 60 * 60 * 1_000;
const DAY_MS = 24 * HOUR_MS;
const TOKEN_BYTES = 32;
const IDLE_LIMIT_MS = 7 * DAY_MS;
const LAST_USE_INTERVAL_MS = HOUR_MS;
export const SESSION_LIFETIME_MS = 30 * DAY_MS;

@Injectable()
export class SessionsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly sessions: SessionRepository,
  ) {}

  async open(tx: Transaction, userId: string): Promise<{ token: string }> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const now = new Date();
    await this.sessions.create(tx, {
      userId,
      tokenHash: hashToken(token),
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
    });
    return { token };
  }

  /** Who opened the session, or `null` if it ended. It counts as a use of the session. */
  async resolve(token: string): Promise<{ user: { id: string; name: string } } | null> {
    const now = new Date();
    const usedAfter = new Date(now.getTime() - IDLE_LIMIT_MS);
    const session = await this.sessions.findOpen(this.database, hashToken(token), {
      now,
      usedAfter,
    });
    if (!session) return null;

    const usedUntil = new Date(now.getTime() - LAST_USE_INTERVAL_MS);
    if (session.lastUsedAt <= usedUntil) {
      await this.sessions.updateLastUse(this.database, session.id, { now, usedUntil });
    }
    return { user: session.user };
  }

  closeAll(tx: Transaction, userId: string): Promise<void> {
    return this.sessions.deleteByUser(tx, userId);
  }

  close(token: string): Promise<void> {
    return this.sessions.delete(this.database, hashToken(token));
  }
}

/** A fast hash is enough: unlike a password, a random token cannot be guessed. */
function hashToken(token: string): Buffer<ArrayBuffer> {
  return createHash('sha256').update(token).digest();
}
