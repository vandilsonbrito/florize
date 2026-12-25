import { Check, House, PackageCheck, Scissors, Store, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import type { OrderStepLabel } from './build-order-timeline';

/** The icons for the steps of `buildOrderTimeline`. */
export const ORDER_STEP_ICONS: Record<OrderStepLabel, ReactNode> = {
  'Pagamento confirmado': <Check />,
  'Em preparo': <Scissors />,
  Pronto: <PackageCheck />,
  'Pronto para retirar': <PackageCheck />,
  'Saiu para entrega': <Truck />,
  Entregue: <House />,
  Retirado: <Store />,
};
