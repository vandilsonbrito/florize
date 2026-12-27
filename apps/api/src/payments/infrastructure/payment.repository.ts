import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';

export interface NewPayment {
  orderId: string;
  amountCents: number;
  checkoutUrl: string;
  checkoutExpiresAt: Date;
  /** What the provider calls the page. */
  providerCheckoutId: string;
}

export interface Page {
  checkoutUrl: string;
  checkoutExpiresAt: Date;
}

@Injectable()
export class PaymentRepository {
  async add({ client, tenantId }: TenantTransaction, payment: NewPayment): Promise<void> {
    const { providerCheckoutId, ...data } = payment;
    const { orderId } = data;
    await client.payment.create({
      data: { ...data, tenantId, status: 'pending' },
      select: { id: true },
    });
    await client.providerCheckout.create({
      data: { providerCheckoutId, tenantId, orderId },
      select: { orderId: true },
    });
  }

  findByOrder({ client, tenantId }: TenantTransaction, orderId: string): Promise<Page | null> {
    return client.payment.findUnique({
      where: { tenantId_orderId: { tenantId, orderId } },
      select: { checkoutUrl: true, checkoutExpiresAt: true },
    });
  }
}
