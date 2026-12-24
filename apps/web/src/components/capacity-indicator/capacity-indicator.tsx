import styles from './capacity-indicator.module.css';
import { describeCapacity } from './describe-capacity';

export interface CapacityIndicatorProps {
  occupied: number;
  total: number;
}

export function CapacityIndicator({ occupied, total }: CapacityIndicatorProps) {
  const { text, showPetals } = describeCapacity(occupied, total);
  return (
    <div className={styles.indicator}>
      {showPetals && <Petals occupied={occupied} total={total} />}
      <strong className={styles.text}>{text}</strong>
    </div>
  );
}

/** Hidden from screen readers, because the text beside it says the same. */
function Petals({ occupied, total }: CapacityIndicatorProps) {
  return (
    <span className={styles.petals} aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <svg key={index} width="15" height="24" viewBox="-14 -49 28 42">
          <path
            className={index < occupied ? styles.full : undefined}
            d="M0 -10C-15 -20 -16 -46 0 -46C16 -46 15 -20 0 -10Z"
          />
        </svg>
      ))}
    </span>
  );
}
