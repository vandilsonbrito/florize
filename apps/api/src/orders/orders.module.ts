import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/index.js';
import { PaymentsModule } from '../payments/index.js';
import { SchedulingModule } from '../scheduling/index.js';
import { OutboxModule } from '../shared/outbox/outbox.module.js';
import { PhotosModule } from '../shared/photos/photos.module.js';
import { TenantsModule } from '../tenants/index.js';
import { AdvanceOrder } from './application/advance-order.js';
import { ConfirmOrder } from './application/confirm-order.js';
import { CreateOrder } from './application/create-order.js';
import { OpenPayment } from './application/open-payment.js';
import { OrderAttempts } from './application/order-attempts.js';
import { PlaceOrder } from './application/place-order.js';
import { ReadDayOrders } from './application/read-day-orders.js';
import { ReadOrderTracking } from './application/read-order-tracking.js';
import { ReadOrder } from './application/read-order.js';
import { ReadPaymentStatus } from './application/read-payment-status.js';
import { SimulatePayment } from './application/simulate-payment.js';
import { OrderPanelRepository } from './infrastructure/order-panel.repository.js';
import { OrderRepository } from './infrastructure/order.repository.js';
import { OrderExpiryModule } from './order-expiry.module.js';
import { OrderLinksController } from './presentation/order-links.controller.js';
import { OrdersController } from './presentation/orders.controller.js';
import { StoreOrdersController } from './presentation/store-orders.controller.js';

/** What was bought, and the places that it holds. */
@Module({
  imports: [
    CatalogModule,
    SchedulingModule,
    TenantsModule,
    PaymentsModule,
    OutboxModule,
    PhotosModule,
    OrderExpiryModule,
  ],
  controllers: [OrdersController, OrderLinksController, StoreOrdersController],
  providers: [
    PlaceOrder,
    OrderAttempts,
    CreateOrder,
    OpenPayment,
    ReadPaymentStatus,
    ReadOrderTracking,
    ConfirmOrder,
    SimulatePayment,
    ReadDayOrders,
    ReadOrder,
    AdvanceOrder,
    OrderRepository,
    OrderPanelRepository,
  ],
})
export class OrdersModule {}
