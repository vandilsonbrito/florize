'use client';

import { Mail, Store, Truck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { StatusBadge } from '../../../components/status-badge/status-badge';
import { Table, type TableProps } from '../../../components/table/table';
import { formatClock } from '../../../lib/date-texts';
import type { DayOrder } from './day-orders';
import styles from './orders.module.css';

/** The id of the number of an order, which tells the buttons of the rows apart. */
export const getCodeId = (orderId: string): string => `pedido-${orderId}`;

interface OrdersTableProps {
  label: string;
  orders: DayOrder[];
  timezone: string;
  /** The button of the next step, or nothing. */
  renderAction(order: DayOrder): ReactNode;
}

export function OrdersTable({ label, orders, timezone, renderAction }: OrdersTableProps) {
  const columns: TableProps<DayOrder>['columns'] = [
    {
      id: 'code',
      header: 'Pedido',
      width: '80px',
      render: (order) => (
        <Link id={getCodeId(order.id)} className={styles.code} href={`/painel/pedidos/${order.id}`}>
          {order.code}
        </Link>
      ),
    },
    {
      id: 'units',
      header: 'Qtd.',
      width: '60px',
      render: (order) => <strong className={styles.units}>{order.units}</strong>,
    },
    { id: 'items', header: 'Arranjo', render: (order) => <Arrangements order={order} /> },
    { id: 'recipient', header: 'Para', width: '22%', render: (order) => <Recipient {...order} /> },
    {
      id: 'status',
      header: 'Situação',
      width: '230px',
      render: (order) => <Situation order={order} timezone={timezone} />,
    },
    { id: 'action', header: '', width: '200px', align: 'end', render: renderAction },
  ];

  return (
    <div className={styles.cells}>
      <Table
        label={label}
        minWidth={920}
        rows={orders}
        getRowKey={(order) => order.id}
        columns={columns}
      />
    </div>
  );
}

function Arrangements({ order }: { order: DayOrder }) {
  return (
    <>
      {order.items.map((item, index) => (
        // Two lines of the same product differ only by the card.
        <strong key={index} className={styles.line}>
          {item.productName}
        </strong>
      ))}
      {order.items.some((item) => item.hasMessage) && (
        <span className={styles.note}>
          <Mail aria-hidden /> Com cartão
        </span>
      )}
    </>
  );
}

function Recipient({ fulfillment, recipientName, neighborhood }: DayOrder) {
  const isDelivery = fulfillment === 'delivery';
  const Icon = isDelivery ? Truck : Store;
  return (
    <div className={styles.recipient}>
      <Icon aria-hidden />
      <div>
        <span className={styles.line}>{recipientName}</span>
        <span className={styles.soft}>{isDelivery ? `Entrega, ${neighborhood}` : 'Retirada'}</span>
      </div>
    </div>
  );
}

function Situation({ order, timezone }: { order: DayOrder; timezone: string }) {
  return (
    <>
      <StatusBadge status={order.status} />
      {order.status === 'pending_payment' && (
        <span className={styles.note}>
          Reservado até {formatClock(order.reservationEndsAt, timezone)}
        </span>
      )}
    </>
  );
}
