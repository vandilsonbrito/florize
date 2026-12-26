'use client';

import { Minus, Plus } from 'lucide-react';
import { IconButton } from '../../../components/icon-button/icon-button';
import styles from './quantity-stepper.module.css';

export interface QuantityStepperProps {
  quantity: number;
  /** The most that still fits in the cart. */
  max: number;
  onChange: (quantity: number) => void;
  /** Which item, where there is more than one, as in "Tulipas". */
  of?: string;
  bordered?: boolean;
}

export function QuantityStepper({ quantity, max, onChange, of, bordered }: QuantityStepperProps) {
  const name = of ? ` a quantidade de ${of}` : '';
  const change = (next: number) => {
    if (next >= 1 && (next < quantity || next <= max)) onChange(next);
  };

  return (
    <div className={bordered ? `${styles.stepper} ${styles.bordered}` : styles.stepper}>
      <IconButton
        label={`Diminuir${name}`}
        icon={<Minus />}
        aria-disabled={quantity <= 1}
        onClick={() => change(quantity - 1)}
      />
      <output className={styles.quantity}>{quantity}</output>
      <IconButton
        label={`Aumentar${name}`}
        icon={<Plus />}
        aria-disabled={quantity >= max}
        onClick={() => change(quantity + 1)}
      />
    </div>
  );
}
