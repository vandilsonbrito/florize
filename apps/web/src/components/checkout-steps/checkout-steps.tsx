import styles from './checkout-steps.module.css';

const STEPS = [1, 2, 3] as const;

export interface CheckoutStepsProps {
  /** 1 is the time slot, 2 the personal data and 3 the payment. */
  current: (typeof STEPS)[number];
}

export function CheckoutSteps({ current }: CheckoutStepsProps) {
  return (
    <div className={styles.steps} role="img" aria-label={`Etapa ${current} de ${STEPS.length}`}>
      {STEPS.map((step) => (
        <span key={step} className={step <= current ? styles.reached : undefined} />
      ))}
    </div>
  );
}
