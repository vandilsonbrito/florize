import { Injectable } from '@nestjs/common';
import type { Transaction } from '../database/database.service.js';

export interface NewTask {
  type: string;
  recordId: string;
  tenantId?: string;
  correlationId: string;
  availableAt: Date;
}

export interface ClaimedTask {
  id: string;
  tenantId: string | null;
  type: string;
  recordId: string;
  correlationId: string;
  /** Counts this execution too. It also tells who holds the task. */
  attempts: number;
}

export interface Claim {
  now: Date;
  lockedUntil: Date;
  limit: number;
}

@Injectable()
export class OutboxRepository {
  async add(tx: Transaction, task: NewTask): Promise<void> {
    await tx.client.outboxMessage.create({ data: task, select: { id: true } });
  }

  /**
   * One statement, so that two workers never take the same task: each one skips the rows that
   * another is taking.
   */
  claim(tx: Transaction, { now, lockedUntil, limit }: Claim): Promise<ClaimedTask[]> {
    return tx.client.$queryRaw<ClaimedTask[]>`
      WITH due AS MATERIALIZED (
        SELECT id FROM outbox_messages
        WHERE processed_at IS NULL AND dead_at IS NULL
          AND available_at <= ${now} AND (locked_until IS NULL OR locked_until <= ${now})
        ORDER BY available_at LIMIT ${limit} FOR UPDATE SKIP LOCKED)
      UPDATE outbox_messages m SET locked_until = ${lockedUntil}, attempts = m.attempts + 1
      FROM due WHERE m.id = due.id
      RETURNING m.id, m.tenant_id AS "tenantId", m.type, m.record_id AS "recordId",
        m.correlation_id AS "correlationId", m.attempts`;
  }

  complete(tx: Transaction, task: ClaimedTask, now: Date): Promise<void> {
    return this.writeIfHeld(tx, task, { processedAt: now });
  }

  retryAt(tx: Transaction, task: ClaimedTask, availableAt: Date): Promise<void> {
    return this.writeIfHeld(tx, task, { availableAt, lockedUntil: null });
  }

  giveUp(tx: Transaction, task: ClaimedTask, now: Date): Promise<void> {
    return this.writeIfHeld(tx, task, { deadAt: now });
  }

  /** A worker so slow that another one claimed the task changes nothing. */
  private async writeIfHeld(
    tx: Transaction,
    { id, attempts }: ClaimedTask,
    data: { processedAt?: Date; deadAt?: Date; availableAt?: Date; lockedUntil?: null },
  ): Promise<void> {
    await tx.client.outboxMessage.updateMany({
      where: { id, attempts, processedAt: null, deadAt: null },
      data,
    });
  }
}
