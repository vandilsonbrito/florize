'use client';

import { Mail, Store, Truck } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '../../../components/status-badge/status-badge';
import { Table, type TableProps } from '../../../components/table/table';
import { formatClock } from '../../../lib/date-texts';
import type { DayOrder } from './day-orders';
import styles from './orders.module.css';

interface OrdersTableProps {
  label: string;
  orders: DayOrder[];
  timezone: string;
}

export function OrdersTable({ label, orders, timezone }: OrdersTableProps) {
  const columns: TableProps<DayOrder>['columns'] = [
    {
      id: 'code',
      header: 'Pedido',
      width: '90px',
      render: (order) => (
        <Link className={styles.code} href={`/painel/pedidos/${order.id}`}>
          {order.code}
        </Link>
      ),
    },
    {
      id: 'units',
      header: 'Qtd.',
      width: '70px',
      render: (order) => <strong className={styles.units}>{order.units}</strong>,
    },
    { id: 'items', header: 'Arranjo', render: (order) => <Arrangements order={order} /> },
    { id: 'recipient', header: 'Para', width: '26%', render: (order) => <Recipient {...order} /> },
    {
      id: 'status',
      header: 'Situação',
      width: '220px',
      render: (order) => <Situation order={order} timezone={timezone} />,
    },
  ];

  return (
    <div className={styles.cells}>
      <Table
        label={label}
        minWidth={720}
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
