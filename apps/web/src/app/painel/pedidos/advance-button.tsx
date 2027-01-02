import { ArrowRight, Check, PackageCheck, Scissors, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import type { OrderStep } from '../../../components/order-card/get-next-order-step';
import { Button } from '../../../components/button/button';
import type { OrderStatus } from '../../../lib/order-types';
import styles from './orders.module.css';

/** The icon of each action, which is the one of the status it leads to. */
const ICONS: Partial<Record<OrderStatus, ReactNode>> = {
  in_preparation: <Scissors />,
  ready: <PackageCheck />,
  out_for_delivery: <Truck />,
  completed: <Check />,
};

interface AdvanceButtonProps {
  step: OrderStep;
  saving: boolean;
  onClick(): void;
  variant: 'primary' | 'secondary';
  /** An arrow after the words, in place of the icon of the status before them. */
  withArrow?: boolean;
  'aria-describedby'?: string;
}

export function AdvanceButton({ step, withArrow = false, ...props }: AdvanceButtonProps) {
  return (
    <Button icon={withArrow ? undefined : ICONS[step.next]} {...props}>
      {step.label}
      {withArrow && <ArrowRight className={styles.arrow} aria-hidden />}
    </Button>
  );
}
