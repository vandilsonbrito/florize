import { Inject, Injectable } from '@nestjs/common';
import { OrderEmails } from '../orders/index.js';
import { ENV, type Env } from '../shared/config/env.js';
import { createLinkToken } from '../shared/links/link-token.js';
import type { TaskHandler } from '../shared/outbox/outbox-runner.js';
import { EmailSender } from './email-sender.js';
import { writeConfirmedEmail } from './order-email-texts.js';

@Injectable()
export class OrderConfirmedEmailTask implements TaskHandler {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly orders: OrderEmails,
    private readonly sender: EmailSender,
  ) {}

  async run({ recordId, tenantId }: Parameters<TaskHandler['run']>[0]): Promise<void> {
    // The task of an order always has its store.
    const order = await this.orders.find(tenantId!, recordId);
    // Cancelled since then: there is nothing to confirm.
    if (!order) return;

    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'order', recordId);
    // The first address of the web is the official one.
    const link = `${this.env.WEB_ORIGIN[0]}/pedido/${token}`;
    await this.sender.send({ to: order.buyerEmail, ...writeConfirmedEmail(order, link) });
  }
}
