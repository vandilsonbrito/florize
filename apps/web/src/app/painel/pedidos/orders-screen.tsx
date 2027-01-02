'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Loading, Skeleton } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { formatClock, formatLongDate } from '../../../lib/date-texts';
import { useList } from '../../../lib/use-list';
import { filterOrders, getDayOrdersPath, groupBySlot, type DayOrder } from './day-orders';
import { EmptyDay } from './empty-day';
import styles from './orders.module.css';
import { PrepareSummary } from './prepare-summary';
import { TimeGroup } from './time-group';

// The summary and two times, with their heights.
const BLOCKS = ['76px', '220px', '220px'];

export function OrdersScreen({ date, timezone }: { date: string; timezone: string }) {
  const { items, hasFailed, isLoading, loadedAt, reload } = useList<DayOrder>(
    getDayOrdersPath(date),
    true,
  );
  const updatedAt =
    loadedAt === null ? null : formatClock(new Date(loadedAt).toISOString(), timezone);
  const title = formatLongDate(date);

  return (
    <div className={styles.page}>
      {/* The name of the page for screen readers, in every state. The date is what is seen. */}
      <div className="visually-hidden">
        <h1>Pedidos</h1>
      </div>
      {hasFailed ? (
        <LoadFailure updatedAt={updatedAt} onRetry={reload} />
      ) : (
        <>
          <header className={styles.header}>
            <div>
              <h2 className={styles.date}>{title}</h2>
              {updatedAt && <p className={styles.soft}>Atualizado às {updatedAt}</p>}
            </div>
            <Button variant="secondary" icon={<RefreshCw />} onClick={reload}>
              Atualizar
            </Button>
          </header>
          {!items || isLoading ? (
            <Loading label="Carregando pedidos">
              {BLOCKS.map((height, index) => (
                <Skeleton key={index} height={height} />
              ))}
            </Loading>
          ) : (
            <DayContent orders={items} date={date} title={title} timezone={timezone} />
          )}
        </>
      )}
    </div>
  );
}

interface DayContentProps {
  orders: DayOrder[];
  date: string;
  title: string;
  timezone: string;
}

function DayContent({ orders, date, title, timezone }: DayContentProps) {
  if (!orders.length) return <EmptyDay date={date} title={title} />;

  return (
    <>
      <PrepareSummary orders={orders} />
      {groupBySlot(filterOrders(orders, 'all')).map((group) => (
        <TimeGroup key={group.slot.id} group={group} timezone={timezone} />
      ))}
    </>
  );
}

function LoadFailure({ updatedAt, onRetry }: { updatedAt: string | null; onRetry(): void }) {
  return (
    <ScreenState
      icon={<CloudOff />}
      title="Não conseguimos atualizar os pedidos"
      headingLevel={2}
      action={
        <Button icon={<RefreshCw />} onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    >
      {updatedAt && `Os dados podem estar desatualizados desde ${updatedAt}. `}
      Confira a internet e tente de novo.
    </ScreenState>
  );
}
