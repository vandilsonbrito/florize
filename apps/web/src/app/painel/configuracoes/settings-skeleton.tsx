import { Loading, Skeleton } from '../../../components/loading/loading';
import { SettingsHeader } from './settings-header';
import styles from './settings.module.css';

export function SettingsSkeleton() {
  return (
    <div className={styles.page}>
      <SettingsHeader />
      <div className={styles.columns}>
        <div className={styles.main}>
          <Loading label="Carregando as configurações">
            <Skeleton height="261px" />
            <Skeleton height="191px" />
          </Loading>
        </div>
        <div className={styles.side}>
          <Skeleton height="202px" />
        </div>
      </div>
    </div>
  );
}
