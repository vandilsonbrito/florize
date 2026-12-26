import { useId } from 'react';
import { Checkbox } from '../../../components/checkbox/checkbox';
import { FieldError } from '../../../components/field/field';
import styles from './schedule.module.css';
import { WEEKDAYS } from './week-rows';

interface DayChoiceProps {
  legend: string;
  /** Every day of the week, unless only some can be chosen. */
  offered?: string[];
  chosen: string[];
  error?: string;
  onChange(days: string[]): void;
}

export function DayChoice({ legend, offered, chosen, error, onChange }: DayChoiceProps) {
  const errorId = useId();
  const days = WEEKDAYS.filter(({ id }) => offered?.includes(id) ?? true);

  return (
    <fieldset className={styles.days} aria-describedby={error ? errorId : undefined}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.dayOptions}>
        {days.map((day) => (
          <Checkbox
            key={day.id}
            label={day.accessibleLabel}
            aria-invalid={error ? true : undefined}
            checked={chosen.includes(day.id)}
            onChange={(event) =>
              onChange(
                event.target.checked ? [...chosen, day.id] : chosen.filter((id) => id !== day.id),
              )
            }
          />
        ))}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </fieldset>
  );
}
