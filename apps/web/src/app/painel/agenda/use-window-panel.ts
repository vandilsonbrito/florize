'use client';

import { useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import {
  applyDraft,
  checkDraft,
  draftOf,
  EMPTY_DRAFT,
  getDays,
  removeDays,
  type DraftErrors,
  type WindowDraft,
} from './window-draft';

export interface WindowPanel {
  action: 'add' | 'edit' | 'remove';
  /** The row that is edited or removed. */
  row?: ScheduleRow;
  draft: WindowDraft;
  errors: DraftErrors;
}

/** The form about one time that is open below the grid. Nothing is saved by it. */
export function useWindowPanel(rows: ScheduleRow[], setRows: (rows: ScheduleRow[]) => void) {
  const [panel, setPanel] = useState<WindowPanel | null>(null);
  /** The form takes the focus when it opens, and not when its tab is shown again. */
  const wantsFocusRef = useRef(false);
  const opener = useRef<HTMLElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  function open(action: WindowPanel['action'], event: MouseEvent<HTMLElement>, row?: ScheduleRow) {
    wantsFocusRef.current = true;
    opener.current = event.currentTarget;
    const draft = row ? draftOf(row) : EMPTY_DRAFT;
    setPanel({ action, row, draft, errors: {} });
  }

  function change(changes: Partial<WindowDraft>): void {
    setPanel((open) => open && { ...open, draft: { ...open.draft, ...changes } });
  }

  /** The button that opened the form may have left with its row. */
  function close(): void {
    flushSync(() => setPanel(null));
    (opener.current?.isConnected ? opener.current : addButton.current)?.focus();
  }

  function confirm(): void {
    if (!panel) return;
    const errors = check(panel);
    if (Object.keys(errors).length) return setPanel({ ...panel, errors });
    const { action, row, draft } = panel;
    flushSync(() =>
      setRows(
        action === 'remove' ? removeDays(rows, row!.id, draft.days) : applyDraft(rows, draft, row),
      ),
    );
    close();
  }

  return { panel, open, change, close, confirm, wantsFocusRef, addButton };
}

function check({ action, row, draft }: WindowPanel): DraftErrors {
  if (action !== 'remove') return checkDraft(draft, row);
  return draft.days.some((day) => getDays(row!).includes(day))
    ? {}
    : { days: 'Escolha ao menos um dia.' };
}

export type WindowPanelControl = ReturnType<typeof useWindowPanel>;
