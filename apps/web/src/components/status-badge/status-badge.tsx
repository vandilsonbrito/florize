import {
  Check,
  CheckCheck,
  CircleCheck,
  Clock,
  Hourglass,
  PackageCheck,
  Scissors,
  TriangleAlert,
  Truck,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { OrderStatus, RefundStatus } from '../../lib/order-types';
import { joinClasses } from '../../lib/join-classes';
import styles from './status-badge.module.css';

type Status = OrderStatus | RefundStatus;

// The build fails when a code has no text or icon.
const BADGES: Record<Status, { text: string; Icon: LucideIcon }> = {
  pending_payment: { text: 'Aguardando pagamento', Icon: Clock },
  confirmed: { text: 'Confirmado', Icon: Check },
  in_preparation: { text: 'Em preparo', Icon: Scissors },
  ready: { text: 'Pronto', Icon: PackageCheck },
  out_for_delivery: { text: 'Saiu para entrega', Icon: Truck },
  completed: { text: 'Concluído', Icon: CheckCheck },
  expired: { text: 'Expirado', Icon: Hourglass },
  cancelled: { text: 'Cancelado', Icon: X },
  refund_pending: { text: 'Estorno solicitado', Icon: Undo2 },
  refunded: { text: 'Estorno concluído', Icon: CircleCheck },
  refund_failed: { text: 'Estorno falhou', Icon: TriangleAlert },
};

export interface StatusBadgeProps {
  status: Status;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const { text, Icon } = BADGES[status];
  return (
    <span className={joinClasses(styles.badge, styles[status])}>
      <Icon className={styles.icon} strokeWidth={2.4} />
      {text}
    </span>
  );
}
