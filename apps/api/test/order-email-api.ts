import { OrderEmails } from '../src/orders/application/order-emails.js';
import { OrderRepository } from '../src/orders/infrastructure/order.repository.js';
import { Reservations } from '../src/scheduling/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { StoresService } from '../src/tenants/index.js';
import type { OrdersApi } from './orders-api.js';

/** Only the worker has `OrderEmails`: it is made here from what the api has too. */
export function orderEmailsOf(shop: OrdersApi): OrderEmails {
  const get = <T>(type: abstract new (...args: never[]) => T) =>
    shop.api.app.app.get(type, { strict: false });
  return new OrderEmails(
    get(DatabaseService),
    get(OrderRepository),
    get(Reservations),
    get(StoresService),
  );
}
