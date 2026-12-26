import { Loading, Skeleton } from '../../../components/loading/loading';
import { ScheduleHeader } from './schedule-header';
import styles from './schedule.module.css';

export function ScheduleSkeleton() {
  return (
    <div className={styles.page}>
      <ScheduleHeader />
      <Loading label="Carregando a agenda">
        <Skeleton height="360px" />
        <Skeleton height="180px" />
      </Loading>
    </div>
  );
}
