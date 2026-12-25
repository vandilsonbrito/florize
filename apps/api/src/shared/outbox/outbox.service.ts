import { Injectable } from '@nestjs/common';
import type { Transaction } from '../database/database.service.js';
import { getCorrelationId } from '../logging/correlation-context.js';
import { OutboxRepository, type NewTask } from './outbox.repository.js';

@Injectable()
export class OutboxService {
  constructor(private readonly outbox: OutboxRepository) {}

  /** In the same transaction as the change, so that both are saved or neither is. */
  add(
    tx: Transaction,
    {
      availableAt = new Date(),
      ...task
    }: Omit<NewTask, 'correlationId' | 'availableAt'> & {
      availableAt?: Date;
    },
  ): Promise<void> {
    return this.outbox.add(tx, { ...task, availableAt, correlationId: getCorrelationId() });
  }
}
