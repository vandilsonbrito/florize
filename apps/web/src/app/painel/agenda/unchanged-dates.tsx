import Link from 'next/link';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { formatDate } from '../../../lib/date-texts';
import styles from './schedule.module.css';

interface UnchangedDatesProps {
  dates: string[];
  onDismiss(): void;
  onOpenDate(date: string): void;
}

/** It does not leave by time: the person still has to look at these dates. */
export function UnchangedDates({ dates, onDismiss, onOpenDate }: UnchangedDatesProps) {
  if (dates.length === 0) return null;
  const title =
    dates.length === 1
      ? '1 data mantém a agenda atual'
      : `${dates.length} datas mantêm a agenda atual`;

  return (
    <Alert
      tone="info"
      title={title}
      actions={
        <Button variant="secondary" onClick={onDismiss}>
          Dispensar
        </Button>
      }
    >
      Nelas, a mudança não vale por causa de reservas, ajustes ou bloqueios.
      <ul className={styles.dates}>
        {dates.map((date) => (
          <li key={date}>
            <Link
              href={`/painel/agenda?data=${date}`}
              className={styles.dateLink}
              // The page stays, with what was typed. A new tab of the browser still opens it.
              onNavigate={(event) => {
                event.preventDefault();
                onOpenDate(date);
              }}
            >
              {formatDate(date)}
            </Link>
          </li>
        ))}
      </ul>
    </Alert>
  );
}
