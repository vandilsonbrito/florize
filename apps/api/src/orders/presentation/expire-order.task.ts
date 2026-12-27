import { Injectable } from '@nestjs/common';
import type { TaskHandler } from '../../shared/outbox/outbox-runner.js';
import { ExpireOrder } from '../application/expire-order.js';

@Injectable()
export class ExpireOrderTask implements TaskHandler {
  constructor(private readonly expireOrder: ExpireOrder) {}

  async run({ recordId, tenantId }: Parameters<TaskHandler['run']>[0]): Promise<void> {
    // The task of an order always has its store.
    const isDone = await this.expireOrder.execute(tenantId!, recordId);
    // The next attempt asks the provider about the page.
    if (!isDone) throw new Error('a page of payment was saved while the order was expiring');
  }
}
