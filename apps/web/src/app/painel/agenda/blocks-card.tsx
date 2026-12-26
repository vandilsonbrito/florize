'use client';

import { Ban, RefreshCw } from 'lucide-react';
import { useId, useRef, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';
import { CardList } from './card-list';
import { formatDate } from '../../../lib/date-texts';
import styles from './schedule.module.css';
import type { BlocksControl } from './use-blocks';
import { formatWindow } from '../../../lib/date-texts';

interface BlocksCardProps {
  canEdit: boolean;
  blocking: BlocksControl;
  /** The date that the form starts with. */
  date: string;
}

export function BlocksCard({ canEdit, blocking, date }: BlocksCardProps) {
  const { list, draft, refusal } = blocking;
  const form = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function open(): void {
    flushSync(() => blocking.open(date));
    form.current?.querySelector('input')?.focus();
  }

  function giveUp(): void {
    flushSync(() => blocking.open(null));
    opener.current?.focus();
  }

  /** After what blocks or frees a time, whose button leaves the page. */
  function follow(isDone: boolean): void {
    const next = isDone ? opener.current : form.current?.querySelector('[aria-invalid="true"]');
    (next as HTMLElement | null | undefined)?.focus();
  }

  return (
    <Card title="Horários bloqueados">
      <div className={styles.day}>
        <CardList list={list} empty="Nenhum horário bloqueado.">
          {(block) => {
            const name = `${formatDate(block.date)}, ${formatWindow(block.startsAt, block.endsAt)}`;
            return (
              <li key={`${block.date} ${block.windowId}`} className={styles.listItem}>
                <div>
                  <strong className={styles.line}>{name}</strong>
                  <span className={styles.detail}>{describeBlocked(block.reserved)}</span>
                </div>
                {canEdit && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void blocking.free(block).then((isDone) => isDone && follow(true))
                    }
                  >
                    Liberar<span className="visually-hidden"> {name}</span>
                  </Button>
                )}
              </li>
            );
          }}
        </CardList>
        {refusal && <Alert tone="error" title={refusal} />}
        {canEdit &&
          (draft ? (
            <BlockForm ref={form} blocking={blocking} onGiveUp={giveUp} onDone={follow} />
          ) : (
            <Button ref={opener} variant="secondary" icon={<Ban />} onClick={open}>
              Bloquear um horário
            </Button>
          ))}
      </div>
    </Card>
  );
}

interface BlockFormProps {
  ref: React.Ref<HTMLFormElement>;
  blocking: BlocksControl;
  onGiveUp(): void;
  onDone(isDone: boolean): void;
}

function BlockForm({ ref, blocking, onGiveUp, onDone }: BlockFormProps) {
  const { draft, errors, formDay, options, chosen } = blocking;
  const titleId = useId();
  const isPast = formDay.day?.isPast;

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    void blocking.submit().then(onDone);
  }

  return (
    <form ref={ref} noValidate aria-labelledby={titleId} className={styles.form} onSubmit={submit}>
      <h3 id={titleId} className={styles.formTitle}>
        Bloquear um horário
      </h3>
      <Field
        label="Data"
        type="date"
        value={draft!.date}
        error={isPast ? 'Use uma data de hoje em diante.' : errors.date}
        onChange={(event) => blocking.change({ date: event.target.value })}
      />
      <Field
        as="select"
        label="Horário"
        value={chosen?.id ?? ''}
        error={errors.windowId}
        onChange={(event) => blocking.change({ windowId: event.target.value })}
      >
        <option value="">Escolha um horário</option>
        {options.map((window) => (
          <option key={window.id} value={window.id}>
            {formatWindow(window.startsAt, window.endsAt)}
          </option>
        ))}
      </Field>
      <TimesNote formDay={formDay} hasOptions={options.length > 0} />
      {chosen?.followsWeek && (
        <Alert tone="info" title="Este horário deixa de seguir a semana padrão nesta data." />
      )}
      <div className={styles.formActions}>
        <Button type="submit" variant="secondary" saving={blocking.isSending}>
          Bloquear horário
        </Button>
        <Button variant="quiet" onClick={onGiveUp}>
          Desistir
        </Button>
      </div>
    </form>
  );
}

function TimesNote({
  formDay: { day, hasFailed, reload },
  hasOptions,
}: {
  formDay: BlocksControl['formDay'];
  hasOptions: boolean;
}) {
  if (hasFailed) {
    return (
      <div role="alert" className={styles.listFailure}>
        <p className={styles.note}>Não foi possível carregar os horários.</p>
        <Button variant="secondary" icon={<RefreshCw />} onClick={reload}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!day || day.isPast || hasOptions) return null;
  return <p className={styles.note}>Não há horários para bloquear neste dia.</p>;
}

function describeBlocked(reserved: number): string {
  if (reserved === 0) return 'Sem novos pedidos';
  return `${reserved} ${reserved === 1 ? 'reservado' : 'reservados'}, sem novos pedidos`;
}
