import { Injectable } from '@nestjs/common';
import { Reservations, type ReservedTime } from '../../scheduling/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { toSkipTake, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { OrderPanelRepository } from '../infrastructure/order-panel.repository.js';

export interface DayOrder {
  id: string;
  code: string;
  version: number;
  status: string;
  units: number;
  fulfillment: string;
  recipientName: string;
  /** `null` in a pickup. */
  neighborhood: string | null;
  reservationEndsAt: Date;
  items: { productId: string; productName: string; quantity: number; hasMessage: boolean }[];
  slot: ReservedTime;
}

type Line = Awaited<ReturnType<OrderPanelRepository['listBySlots']>>[number];

/** All the orders of a date, whatever their status, in blocks. */
@Injectable()
export class ReadDayOrders {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderPanelRepository,
    private readonly reservations: Reservations,
  ) {}

  execute(tenantId: string, date: string, query: PageQuery): Promise<Page<DayOrder>> {
    return this.database.withTenant(tenantId, (tx) => this.read(tx, date, query));
  }

  private async read(
    tx: TenantTransaction,
    date: string,
    query: PageQuery,
  ): Promise<Page<DayOrder>> {
    const times = await this.reservations.listTimes(tx, date);
    const slots = new Map(times.map((time) => [time.id, time]));
    const slotIds = [...slots.keys()];
    const lines = await this.orders.listBySlots(tx, slotIds, toSkipTake(query));
    const totalItems = await this.orders.countBySlots(tx, slotIds);
    const items = lines.map((line) => toDayOrder(line, slots));
    return { items, ...query, totalItems };
  }
}

function toDayOrder(line: Line, slots: Map<string, ReservedTime>): DayOrder {
  const { slotId, fulfillmentType, deliveryNeighborhood, items, ...order } = line;
  return {
    ...order,
    fulfillment: fulfillmentType,
    neighborhood: deliveryNeighborhood,
    items: items.map(({ message, ...item }) => ({ ...item, hasMessage: message !== null })),
    slot: slots.get(slotId)!,
  };
}
