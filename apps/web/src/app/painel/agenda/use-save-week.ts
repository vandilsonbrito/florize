'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import { sendToApi } from '../../../lib/api-client';
import { describeRefusal, markCells, type SaveRefusal } from './save-refusal';
import type { SavedWeek } from './schedule';
import { toRows, toWindows } from './week-rows';

interface Draft {
  rows: ScheduleRow[];
  setRows: Dispatch<SetStateAction<ScheduleRow[]>>;
  minLeadHours: number;
}

/** Saves the week and the lead time. What was typed stays when the api refuses it. */
export function useSaveWeek({ rows, setRows, minLeadHours }: Draft) {
  const [isSaving, setIsSaving] = useState(false);
  const [refusal, setRefusal] = useState<SaveRefusal | null>(null);
  const [unchangedDates, setUnchangedDates] = useState<string[]>([]);
  const [toast, setToast] = useState<{ id: string; message: string } | null>(null);

  // The first marked cell of the grid takes the focus, when the grid is on the screen.
  useEffect(() => {
    if (refusal) document.querySelector<HTMLElement>('table [aria-invalid="true"]')?.focus();
  }, [refusal]);

  async function save(): Promise<void> {
    setIsSaving(true);
    setRefusal(null);
    setToast(null);
    const windows = toWindows(rows);
    const failure = await sendToApi(
      'PUT',
      '/api/v1/store/schedule',
      { minLeadHours, windows },
      (body) => keep(body as SavedWeek),
    );
    setIsSaving(false);
    if (!failure) return setToast({ id: crypto.randomUUID(), message: 'Agenda salva.' });

    const refused = describeRefusal(failure, windows);
    setRefusal(refused);
    setRows((current) => markCells(current, refused.cells));
  }

  function keep(saved: SavedWeek): void {
    // What was typed while the answer was on its way is newer than the answer.
    setRows((current) => (current === rows ? toRows(saved.windows) : current));
    // The dates of an earlier save stay until someone dismisses them.
    setUnchangedDates((shown) => [...new Set([...shown, ...saved.unchangedDates])].sort());
  }

  return {
    save,
    isSaving,
    refusal,
    unchangedDates,
    dismissDates: () => setUnchangedDates([]),
    toast,
    dismissToast: () => setToast(null),
  };
}
