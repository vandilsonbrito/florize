'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/button/button';
import { FilterGroup } from '../../../components/filter-group/filter-group';
import { Loading, Skeleton } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { Toast } from '../../../components/toast/toast';
import { formatClock, formatLongDate } from '../../../lib/date-texts';
import { useList } from '../../../lib/use-list';
import { AdvanceButton } from './advance-button';
import { getAdvanceStep } from './advance-texts';
import { DayNavigation } from './day-navigation';
import {
  countByFilter,
  filterOrders,
  getDayOrdersPath,
  groupBySlot,
  type DayOrder,
  type FilterId,
} from './day-orders';
import { EmptyDay } from './empty-day';
import styles from './orders.module.css';
import { getCodeId } from './orders-table';
import { PrepareSummary } from './prepare-summary';
import { RefusalNotice } from './refusal-notice';
import { TimeGroup } from './time-group';
import { useAdvanceOrder } from './use-advance-order';

// The summary and two times, with their heights.
const BLOCKS = ['76px', '220px', '220px'];

export function OrdersScreen({ date, timezone }: { date: string; timezone: string }) {
  const { items, hasFailed, isLoading, loadedAt, reload } = useList<DayOrder>(
    getDayOrdersPath(date),
    true,
  );
  // Here, and not with the list, so that "Atualizar" keeps the filter.
  const [filter, setFilter] = useState<FilterId>('all');
  const { orders, renderAction, refusal, toast, dismissToast } = useListAdvance(items);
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
            <div className={styles.actions}>
              <DayNavigation date={date} />
              <Button variant="secondary" icon={<RefreshCw />} onClick={reload}>
                Atualizar
              </Button>
            </div>
          </header>
          <RefusalNotice refusal={refusal} timezone={timezone} namesTheOrder />
          {!orders || isLoading ? (
            <Loading label="Carregando pedidos">
              {BLOCKS.map((height, index) => (
                <Skeleton key={index} height={height} />
              ))}
            </Loading>
          ) : (
            <DayContent
              orders={orders}
              renderAction={renderAction}
              filter={filter}
              onFilter={setFilter}
              date={date}
              title={title}
              timezone={timezone}
            />
          )}
        </>
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

/** The orders of the list, with what changed since they came, and the button of each one. */
function useListAdvance(items: DayOrder[] | null) {
  const { advance, isSending, ...outcome } = useAdvanceOrder();
  const [changes, setChanges] = useState<Record<string, Pick<DayOrder, 'status' | 'version'>>>({});

  // A list asked again may already be newer than what is kept here.
  const orders =
    items &&
    items.map((order) => {
      const change = changes[order.id];
      return change && change.version > order.version ? { ...order, ...change } : order;
    });

  const renderAction = (order: DayOrder) => {
    const step = getAdvanceStep(order.status, order.fulfillment, 'list');
    if (!step) return null;
    return (
      <AdvanceButton
        step={step}
        variant={step.next === 'ready' ? 'primary' : 'secondary'}
        saving={isSending(order.id)}
        aria-describedby={getCodeId(order.id)}
        onClick={() =>
          void advance(order, step.next, ({ status, version }) =>
            setChanges((before) => ({ ...before, [order.id]: { status, version } })),
          )
        }
      />
    );
  };

  return { orders, renderAction, ...outcome };
}

interface DayContentProps {
  orders: DayOrder[];
  filter: FilterId;
  onFilter(filter: FilterId): void;
  date: string;
  title: string;
  timezone: string;
  renderAction(order: DayOrder): ReactNode;
}

function DayContent(props: DayContentProps) {
  const { orders, filter, onFilter, date, title, timezone, renderAction } = props;
  if (!orders.length) return <EmptyDay date={date} title={title} />;
  const groups = groupBySlot(filterOrders(orders, filter));

  return (
    <>
      <PrepareSummary orders={orders} />
      <FilterGroup
        label="Filtrar por situação"
        filters={countByFilter(orders)}
        selected={filter}
        onSelect={onFilter}
      />
      {!groups.length && <p>Não há pedidos nessa situação.</p>}
      {groups.map((group) => (
        <TimeGroup
          key={group.slot.id}
          group={group}
          timezone={timezone}
          renderAction={renderAction}
        />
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
