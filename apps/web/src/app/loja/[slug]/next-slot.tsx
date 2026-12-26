'use client';

import { CalendarCheck } from 'lucide-react';
import { formatDate, formatTime } from '../../../lib/date-texts';
import { useAnswer } from '../../../lib/use-answer';
import type { Availability } from './horario/use-availability';
import styles from './next-slot.module.css';

/**
 * The closest time for 1 arrangement. It is asked apart, so that it holds nothing of the page, and
 * without an answer or a time there is only the space that it had.
 */
export function NextSlot({ slug }: { slug: string }) {
  const { data } = useAnswer<Availability>(`/api/v1/stores/${slug}/availability?quantity=1`);
  const next = data?.firstAvailable;

  return (
    <div className={styles.next}>
      {next && (
        <>
          <CalendarCheck aria-hidden />
          <span>
            Próxima vaga:{' '}
            <strong>
              {next.date === data.today ? 'hoje' : formatDate(next.date)}, das{' '}
              {formatTime(next.startsAt)} às {formatTime(next.endsAt)}
            </strong>
          </span>
        </>
      )}
    </div>
  );
}
