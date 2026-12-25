import { Loading, Skeleton } from '../../../components/loading/loading';
import { TeamHeader } from './team-header';
import styles from './team.module.css';

export function TeamSkeleton() {
  return (
    <div className={styles.page}>
      <TeamHeader />
      <Loading label="Carregando a equipe">
        <Skeleton height="260px" />
      </Loading>
    </div>
  );
}
