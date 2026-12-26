'use client';

import { CalendarOff } from 'lucide-react';
import { useId, useRef, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { ConfirmDialog } from '../../../components/confirm-dialog/confirm-dialog';
import { Field } from '../../../components/field/field';
import { CardList } from './card-list';
import { formatDate } from '../../../lib/date-texts';
import styles from './schedule.module.css';
import type { ClosuresControl } from './use-closures';

interface ClosuresCardProps {
  canEdit: boolean;
  closing: ClosuresControl;
  /** The date that the form starts with. */
  date: string;
}

export function ClosuresCard({ canEdit, closing, date }: ClosuresCardProps) {
  const { list, draft, refusal } = closing;
  const titleId = useId();
  const form = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function open(): void {
    flushSync(() => closing.open(date));
    form.current?.querySelector('input')?.focus();
  }

  function giveUp(): void {
    flushSync(() => closing.open(null));
    opener.current?.focus();
  }

  /** After what closes or reopens a date, whose button leaves the page. */
  function follow(isDone: boolean): void {
    const next = isDone ? opener.current : form.current?.querySelector('[aria-invalid="true"]');
    (next as HTMLElement | null | undefined)?.focus();
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    void closing.submit().then(follow);
  }

  return (
    <Card title="Datas fechadas">
      <div className={styles.day}>
        <CardList list={list} empty="Nenhuma data fechada.">
          {(closure) => (
            <li key={closure.date} className={styles.listItem}>
              <div>
                <strong className={styles.line}>{formatDate(closure.date)}</strong>
                {closure.reason && <span className={styles.detail}>{closure.reason}</span>}
              </div>
              {canEdit && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void closing.reopen(closure.date).then((isDone) => isDone && follow(true))
                  }
                >
                  Reabrir<span className="visually-hidden"> {formatDate(closure.date)}</span>
                </Button>
              )}
            </li>
          )}
        </CardList>
        {refusal && <Alert tone="error" title={refusal} />}
        {canEdit &&
          (draft ? (
            <form
              ref={form}
              noValidate
              aria-labelledby={titleId}
              className={styles.form}
              onSubmit={submit}
            >
              <h3 id={titleId} className={styles.formTitle}>
                Fechar uma data
              </h3>
              <Field
                label="Data"
                type="date"
                value={draft.date}
                error={closing.errors.date}
                onChange={(event) => closing.change({ date: event.target.value })}
              />
              <Field
                label="Motivo"
                optional
                value={draft.reason}
                error={closing.errors.reason}
                onChange={(event) => closing.change({ reason: event.target.value })}
              />
              <div className={styles.formActions}>
                <Button type="submit" variant="secondary" saving={closing.isSending}>
                  Fechar data
                </Button>
                <Button variant="quiet" onClick={giveUp}>
                  Desistir
                </Button>
              </div>
            </form>
          ) : (
            <Button ref={opener} variant="secondary" icon={<CalendarOff />} onClick={open}>
              Fechar uma data
            </Button>
          ))}
      </div>
      <Confirmation closing={closing} onClosed={follow} />
    </Card>
  );
}

function Confirmation({
  closing: { draft, pending, isSending, confirm, keep },
  onClosed,
}: {
  closing: ClosuresControl;
  onClosed(isDone: boolean): void;
}) {
  return (
    <ConfirmDialog
      open={pending !== null}
      title={draft?.date ? `Fechar ${formatDate(draft.date)}?` : ''}
      confirmLabel="Fechar data"
      cancelLabel="Manter aberta"
      confirmVariant="danger"
      saving={isSending}
      savingText="Fechando"
      onConfirm={() => void confirm().then((isDone) => isDone && onClosed(true))}
      onCancel={keep}
    >
      {pending?.hasChanged && <p>O total mudou enquanto você confirmava.</p>}
      <p>{describeReserved(pending?.reserved ?? 0)}</p>
      <p>Ninguém mais poderá comprar para essa data.</p>
    </ConfirmDialog>
  );
}

function describeReserved(reserved: number): string {
  if (reserved === 0) return 'Não há arranjos reservados neste dia.';
  if (reserved === 1) return '1 arranjo está reservado neste dia e continua valendo.';
  return `${reserved} arranjos estão reservados neste dia e continuam valendo.`;
}
