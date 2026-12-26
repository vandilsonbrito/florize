import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import styles from './schedule.module.css';

export function WeekNavigation({
  previousDate,
  nextDate,
  onChange,
}: {
  /** `null` at the ends, where the button stays and does not work. */
  previousDate: string | null;
  nextDate: string | null;
  onChange: (date: string) => void;
}) {
  return (
    <div className={styles.weeks}>
      <Button
        variant="outline"
        icon={<ChevronLeft />}
        disabled={previousDate === null}
        onClick={() => previousDate && onChange(previousDate)}
      >
        Semana anterior
      </Button>
      <Button
        variant="outline"
        icon={<ChevronRight />}
        disabled={nextDate === null}
        onClick={() => nextDate && onChange(nextDate)}
      >
        Próxima semana
      </Button>
    </div>
  );
}
