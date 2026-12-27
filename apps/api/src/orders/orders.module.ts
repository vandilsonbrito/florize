import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/index.js';
import { SchedulingModule } from '../scheduling/index.js';
import { OutboxModule } from '../shared/outbox/outbox.module.js';
import { TenantsModule } from '../tenants/index.js';
import { CreateOrder } from './application/create-order.js';
import { OrderAttempts } from './application/order-attempts.js';
import { PlaceOrder } from './application/place-order.js';
import { OrderRepository } from './infrastructure/order.repository.js';
import { OrdersController } from './presentation/orders.controller.js';

/** What was bought, and the places that it holds. */
@Module({
  imports: [CatalogModule, SchedulingModule, TenantsModule, OutboxModule],
  controllers: [OrdersController],
  providers: [PlaceOrder, OrderAttempts, CreateOrder, OrderRepository],
})
export class OrdersModule {}
