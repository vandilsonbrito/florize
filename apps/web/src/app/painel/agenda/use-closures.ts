'use client';

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { isDate } from './format-date';
import { getDayPath, type Closure, type Day } from './schedule';
import { useList } from '../../../lib/use-list';

const PATH = '/api/v1/store/schedule/closures';
const PAST_DATE = 'Use uma data de hoje em diante.';
const LONG_REASON = 'Use até 100 caracteres.';

export interface ClosureDraft {
  date: string;
  reason: string;
}

/** What waits for the confirmation of the person. */
export interface PendingClosure {
  reserved: number;
  /** The number is not the one that the person saw before. */
  hasChanged: boolean;
}

interface ClosuresOptions {
  isShown: boolean;
  reloadDay(): void;
  notify(message: string): void;
}

/** The closed dates, the form that closes one and what reopens them. */
export function useClosures({ isShown, reloadDay, notify }: ClosuresOptions) {
  const list = useList<Closure>(PATH, isShown);
  const [draft, setDraft] = useState<ClosureDraft | null>(null);
  const [errors, setErrors] = useState<Partial<ClosureDraft>>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingClosure | null>(null);
  const [isSending, setIsSending] = useState(false);

  function change(changes: Partial<ClosureDraft>): void {
    setDraft((current) => current && { ...current, ...changes });
    setErrors({});
  }

  function open(date: string | null): void {
    setDraft(date === null ? null : { date, reason: '' });
    setErrors({});
    setRefusal(null);
  }

  function changed(message: string): void {
    list.reload();
    reloadDay();
    notify(message);
  }

  /** Sends one request at a time. */
  async function hold(send: () => Promise<boolean>): Promise<boolean> {
    if (isSending) return false;
    setIsSending(true);
    setRefusal(null);
    const isDone = await send();
    setIsSending(false);
    return isDone;
  }

  /** Reads the date first, to tell how many are reserved. Returns whether it was closed. */
  async function submit(): Promise<boolean> {
    if (!draft) return false;
    const found = checkClosure(draft);
    if (Object.keys(found).length) {
      flushSync(() => setErrors(found));
      return false;
    }
    return hold(async () => {
      let day: Day | undefined;
      const failure = await sendToApi('GET', getDayPath(draft.date), undefined, (body) => {
        day = body as Day;
      });
      if (failure) return refuse(failure);
      if (day!.isPast) {
        flushSync(() => setErrors({ date: PAST_DATE }));
        return false;
      }
      const reserved = day!.windows.reduce((total, window) => total + window.reserved, 0);
      if (!reserved) return close(draft, 0);
      setPending({ reserved, hasChanged: false });
      return false;
    });
  }

  async function close({ date, reason }: ClosureDraft, expected: number): Promise<boolean> {
    const values = { reason: reason.trim() || null, expectedReservedUnits: expected };
    const failure = await sendToApi('PUT', `${PATH}/${date}`, values);
    if (failure?.code === 'RESERVED_CHANGED') {
      setPending({ reserved: Number(failure.details?.reservedUnits), hasChanged: true });
      return false;
    }
    // The dialog goes first, because it gives the focus back to a button of the form.
    flushSync(() => setPending(null));
    if (failure) return refuse(failure);
    flushSync(() => open(null));
    changed('Data fechada.');
    return true;
  }

  function refuse(failure: ApiFailure): false {
    const paths = failure.fields.map(({ path }) => path);
    flushSync(() => {
      if (paths.includes('date')) setErrors({ date: PAST_DATE });
      else if (paths.includes('reason')) setErrors({ reason: LONG_REASON });
      else setRefusal(getFailureMessage(failure, 'fechar a data'));
    });
    return false;
  }

  const confirm = () =>
    hold(async () => Boolean(draft && pending) && close(draft!, pending!.reserved));

  const reopen = (date: string) =>
    hold(async () => {
      const failure = await sendToApi('DELETE', `${PATH}/${date}`);
      if (!failure) changed('Data reaberta.');
      else setRefusal(getFailureMessage(failure, 'reabrir a data'));
      return !failure;
    });

  return {
    list,
    draft,
    errors,
    refusal,
    pending,
    isSending,
    open,
    change,
    submit,
    confirm,
    keep: () => setPending(null),
    reopen,
  };
}

function checkClosure({ date, reason }: ClosureDraft): Partial<ClosureDraft> {
  return {
    ...(!isDate(date) && { date: 'Escolha uma data.' }),
    // As the api does: an emoji is one, and not the two of `length`.
    ...([...reason.trim()].length > 100 && { reason: LONG_REASON }),
  };
}

export type ClosuresControl = ReturnType<typeof useClosures>;
