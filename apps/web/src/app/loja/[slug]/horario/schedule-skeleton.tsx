import { Loading, Skeleton } from '../../../../components/loading/loading';
import styles from './schedule.module.css';

const DAYS = [1, 2, 3, 4, 5, 6, 7, 8];
const SLOTS = [1, 2, 3];

/** Blocks with the shape of the days and the times. */
export function ScheduleSkeleton() {
  return (
    <Loading label="Carregando horários">
      <div className={styles.dayBlocks}>
        {DAYS.map((day) => (
          <Skeleton key={day} height="84px" />
        ))}
      </div>
      {SLOTS.map((slot) => (
        <Skeleton key={slot} height="58px" />
      ))}
    </Loading>
  );
}
