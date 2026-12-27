import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/index.js';
import { SchedulingModule } from '../scheduling/index.js';
import { ExpireOrder } from './application/expire-order.js';
import { OrderRepository } from './infrastructure/order.repository.js';
import { ExpireOrderTask } from './presentation/expire-order.task.js';

/** Apart from the rest of the orders, so that the worker does not load what only the api has. */
@Module({
  imports: [PaymentsModule, SchedulingModule],
  providers: [ExpireOrder, ExpireOrderTask, OrderRepository],
  exports: [ExpireOrder, ExpireOrderTask],
})
export class OrderExpiryModule {}
