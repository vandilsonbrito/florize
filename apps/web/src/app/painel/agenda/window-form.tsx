'use client';

import { useEffect, useId, useRef, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '../../../components/button/button';
import { Field } from '../../../components/field/field';
import { DayChoice } from './day-choice';
import styles from './schedule.module.css';
import type { WindowPanel, WindowPanelControl } from './use-window-panel';
import { getDays } from './window-draft';

const SUBMIT_LABELS = { add: 'Adicionar à grade', edit: 'Salvar horário', remove: 'Remover' };

/** "Novo horário", and the edit and the removal of a time of the grid. */
export function WindowForm({
  panel,
  control,
}: {
  panel: WindowPanel;
  control: WindowPanelControl;
}) {
  const titleId = useId();
  const form = useRef<HTMLFormElement>(null);
  const { wantsFocusRef } = control;

  useEffect(() => {
    if (!wantsFocusRef.current) return;
    wantsFocusRef.current = false;
    form.current?.querySelector('input')?.focus();
  }, [wantsFocusRef]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    flushSync(control.confirm);
    // With an error the form stays, and the first field to fix takes the focus.
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  return (
    <form ref={form} noValidate aria-labelledby={titleId} className={styles.form} onSubmit={submit}>
      <h3 id={titleId} className={styles.formTitle}>
        {getTitle(panel)}
      </h3>
      {panel.action === 'remove' ? (
        <DayChoice
          legend="Tirar o horário de quais dias?"
          offered={getDays(panel.row!)}
          chosen={panel.draft.days}
          error={panel.errors.days}
          onChange={(days) => control.change({ days })}
        />
      ) : (
        <TimeFields panel={panel} onChange={control.change} />
      )}
      <div className={styles.formActions}>
        <Button type="submit" variant={panel.action === 'remove' ? 'danger-outline' : 'secondary'}>
          {SUBMIT_LABELS[panel.action]}
        </Button>
        <Button variant="quiet" onClick={control.close}>
          Desistir
        </Button>
      </div>
    </form>
  );
}

function getTitle({ action, row }: WindowPanel): string {
  if (action === 'add') return 'Novo horário';
  return `${action === 'edit' ? 'Editar' : 'Remover'} ${row!.label}`;
}

interface TimeFieldsProps {
  panel: WindowPanel;
  onChange: WindowPanelControl['change'];
}

function TimeFields({ panel: { draft, errors, row }, onChange }: TimeFieldsProps) {
  // In an edit, the number can stay empty only when there is one for each day to keep.
  const keepsEachDay = row && draft.capacity === '';
  return (
    <>
      <div className={styles.times}>
        <Field
          label="Início"
          type="time"
          value={draft.startsAt}
          error={errors.startsAt}
          onChange={(event) => onChange({ startsAt: event.target.value })}
        />
        <Field
          label="Fim"
          type="time"
          value={draft.endsAt}
          error={errors.endsAt}
          onChange={(event) => onChange({ endsAt: event.target.value })}
        />
      </div>
      <DayChoice
        legend="Dias da semana"
        chosen={draft.days}
        error={errors.days}
        onChange={(days) => onChange({ days })}
      />
      <div className={styles.times}>
        <Field
          label="Vagas"
          inputMode="numeric"
          autoComplete="off"
          help={keepsEachDay ? 'Em branco, cada dia mantém as vagas que tem.' : undefined}
          value={draft.capacity}
          error={errors.capacity}
          onChange={(event) => onChange({ capacity: event.target.value })}
        />
      </div>
    </>
  );
}
