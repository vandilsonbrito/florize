import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/index.js';
import { SchedulingModule } from '../scheduling/index.js';
import { OutboxModule } from '../shared/outbox/outbox.module.js';
import { CreateOrder } from './application/create-order.js';
import { OrderRepository } from './infrastructure/order.repository.js';

/** What was bought, and the places that it holds. */
@Module({
  imports: [CatalogModule, SchedulingModule, OutboxModule],
  providers: [CreateOrder, OrderRepository],
})
export class OrdersModule {}
