import { Module } from '@nestjs/common';
import { SchedulingModule } from '../scheduling/index.js';
import { TenantsModule } from '../tenants/index.js';
import { OrderEmails } from './application/order-emails.js';
import { OrderRepository } from './infrastructure/order.repository.js';

/** Apart from the rest of the orders, so that the worker does not load what only the api has. */
@Module({
  imports: [SchedulingModule, TenantsModule],
  providers: [OrderEmails, OrderRepository],
  exports: [OrderEmails],
})
export class OrderEmailsModule {}
