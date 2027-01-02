import { useId, type ReactNode } from 'react';
import { CapacityIndicator } from '../../../components/capacity-indicator/capacity-indicator';
import { formatWindow } from '../../../lib/date-texts';
import type { DayOrder, SlotGroup } from './day-orders';
import { OrdersTable } from './orders-table';
import styles from './orders.module.css';

interface TimeGroupProps {
  group: SlotGroup;
  timezone: string;
  renderAction(order: DayOrder): ReactNode;
}

export function TimeGroup({ group, timezone, renderAction }: TimeGroupProps) {
  const { slot, isFull, orders } = group;
  const titleId = useId();
  const time = formatWindow(slot.startsAt, slot.endsAt);

  return (
    <section className={styles.group} aria-labelledby={titleId}>
      <header className={styles.groupHeader}>
        <h3 id={titleId}>{time}</h3>
        <CapacityIndicator occupied={slot.reserved} total={slot.capacity} countsWhenFull />
        {isFull && <strong className={styles.full}>Esgotado</strong>}
      </header>
      <OrdersTable
        label={`Pedidos das ${time}`}
        orders={orders}
        timezone={timezone}
        renderAction={renderAction}
      />
    </section>
  );
}
