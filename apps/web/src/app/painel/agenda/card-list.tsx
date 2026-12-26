import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../../../components/button/button';
import { Loading, Skeleton } from '../../../components/loading/loading';
import styles from './schedule.module.css';
import type { useList } from '../../../lib/use-list';

interface CardListProps<Item> {
  list: ReturnType<typeof useList<Item>>;
  empty: string;
  /** The `li` of one item. */
  children(item: Item): ReactNode;
}

export function CardList<Item>({ list, empty, children }: CardListProps<Item>) {
  const { items, hasFailed, reload } = list;
  if (hasFailed) {
    return (
      <div role="alert" className={styles.listFailure}>
        <p className={styles.note}>Não foi possível carregar a lista.</p>
        <Button variant="secondary" icon={<RefreshCw />} onClick={reload}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!items) {
    return (
      <Loading label="Carregando a lista">
        <Skeleton height="64px" />
      </Loading>
    );
  }
  if (!items.length) return <p className={styles.note}>{empty}</p>;

  return <ul className={styles.list}>{items.map(children)}</ul>;
}
