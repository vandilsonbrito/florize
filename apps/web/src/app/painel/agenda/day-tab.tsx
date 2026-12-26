import { Ban, CloudOff, RefreshCw } from 'lucide-react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';
import { Loading, Skeleton } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { BlocksCard } from './blocks-card';
import { ClosuresCard } from './closures-card';
import { DayWindows } from './day-windows';
import { formatDate } from '../../../lib/date-texts';
import styles from './schedule.module.css';
import type { Day } from './schedule';
import type { BlocksControl } from './use-blocks';
import type { ClosuresControl } from './use-closures';
import type { useDay } from './use-day';
import type { useDayChanges } from './use-day-changes';

interface DayTabProps {
  canEdit: boolean;
  date: string;
  /** What the field shows, which may not be a whole date yet. */
  typedDate: string;
  onDateChange(typed: string): void;
  read: ReturnType<typeof useDay>;
  changes: ReturnType<typeof useDayChanges>;
  closing: ClosuresControl;
  blocking: BlocksControl;
}

export function DayTab(props: DayTabProps) {
  const { canEdit, date, typedDate, onDateChange, read, changes, closing, blocking } = props;
  return (
    <div className={styles.panel}>
      <Card title={`Horários de ${formatDate(date)}`}>
        <div className={styles.day}>
          <div className={styles.times}>
            <Field
              label="Data"
              type="date"
              value={typedDate}
              onChange={(event) => onDateChange(event.target.value)}
            />
          </div>
          <DayContent canEdit={canEdit} read={read} changes={changes} />
          <Refusal date={date} changes={changes} />
        </div>
      </Card>
      <div className={styles.cards}>
        <ClosuresCard canEdit={canEdit} closing={closing} date={date} />
        <BlocksCard canEdit={canEdit} blocking={blocking} date={date} />
      </div>
    </div>
  );
}

function DayContent({ canEdit, read, changes }: Pick<DayTabProps, 'canEdit' | 'read' | 'changes'>) {
  const { day, hasFailed, reload } = read;
  if (hasFailed) return <DayFailure onRetry={reload} />;
  if (!day) {
    return (
      <Loading label="Carregando o dia">
        <Skeleton height="160px" />
      </Loading>
    );
  }

  return (
    <>
      {day.closure && <Closed day={day} />}
      {day.isPast && <p className={styles.note}>Datas que já passaram são só para leitura.</p>}
      {day.windows.length === 0 ? (
        <p className={styles.note}>Não há horários neste dia.</p>
      ) : (
        <DayWindows day={day} readOnly={!canEdit || day.isPast} changes={changes} />
      )}
    </>
  );
}

function DayFailure({ onRetry }: { onRetry(): void }) {
  return (
    <ScreenState
      icon={<CloudOff />}
      title="Não foi possível carregar este dia"
      headingLevel={3}
      action={
        <Button variant="secondary" icon={<RefreshCw />} onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    >
      Confira a internet e tente de novo.
    </ScreenState>
  );
}

function Closed({ day: { closure, windows } }: { day: Day }) {
  const reserved = windows.reduce((total, window) => total + window.reserved, 0);
  return (
    <Alert tone="info" title="Data fechada">
      {closure?.reason && <div>{closure.reason}</div>}
      {describeReserved(reserved)}
    </Alert>
  );
}

function describeReserved(reserved: number): string {
  if (reserved === 0) return 'Não há arranjos reservados.';
  if (reserved === 1) return '1 arranjo continua reservado.';
  return `${reserved} arranjos continuam reservados.`;
}

function Refusal({ date, changes }: { date: string; changes: DayTabProps['changes'] }) {
  const { refusal } = changes;
  if (refusal?.date !== date) return null;
  const { title, text, blockable } = refusal;

  return (
    <Alert
      tone="error"
      title={title}
      actions={
        blockable && (
          <Button icon={<Ban />} onClick={() => changes.block(date, blockable)}>
            Bloquear horário
          </Button>
        )
      }
    >
      {text}
    </Alert>
  );
}
