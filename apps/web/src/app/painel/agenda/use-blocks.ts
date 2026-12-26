'use client';

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { isDate } from './format-date';
import { getDayPath, type Block, type Day } from './schedule';
import { useDay } from './use-day';
import { useList } from '../../../lib/use-list';

export interface BlockDraft {
  date: string;
  windowId: string;
}

interface BlocksOptions {
  isShown: boolean;
  /** For the date that the tab shows, which may be the one that changed. */
  replaceDay(day: Day): void;
  notify(message: string): void;
}

/** The blocked times, the form that blocks one and what frees them. */
export function useBlocks({ isShown, replaceDay, notify }: BlocksOptions) {
  const list = useList<Block>('/api/v1/store/schedule/blocks', isShown);
  const [draft, setDraft] = useState<BlockDraft | null>(null);
  const [errors, setErrors] = useState<Partial<BlockDraft>>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const formDay = useDay(draft?.date ?? '', isShown && isDate(draft?.date ?? ''));
  const { day } = formDay;
  const options = day?.isPast ? [] : (day?.windows.filter((window) => !window.isBlocked) ?? []);
  const chosen = options.find((window) => window.id === draft?.windowId);

  function change(changes: Partial<BlockDraft>): void {
    setDraft((current) => current && { ...current, ...changes });
    setErrors({});
    setRefusal(null);
  }

  function open(date: string | null): void {
    setDraft(date === null ? null : { date, windowId: '' });
    setErrors({});
    setRefusal(null);
  }

  function keep(changed: Day, message: string): void {
    replaceDay(changed);
    formDay.replace(changed);
    list.reload();
    notify(message);
  }

  /** Sends one request at a time. */
  async function send(
    method: 'PUT' | 'DELETE',
    date: string,
    windowId: string,
    message: string,
  ): Promise<ApiFailure | null | undefined> {
    if (isSending) return;
    setIsSending(true);
    setRefusal(null);
    const path = `${getDayPath(date)}/windows/${windowId}/block`;
    const failure = await sendToApi(method, path, undefined, (body) => keep(body as Day, message));
    setIsSending(false);
    return failure;
  }

  function check(): Partial<BlockDraft> {
    if (!isDate(draft!.date)) return { date: 'Escolha uma data.' };
    return chosen || !day || day.isPast ? {} : { windowId: 'Escolha um horário.' };
  }

  /** Returns whether the time was blocked. */
  async function submit(): Promise<boolean> {
    if (!draft) return false;
    const found = check();
    flushSync(() => setErrors(found));
    if (!chosen) return false;
    const failure = await send('PUT', draft.date, chosen.id, 'Horário bloqueado.');
    if (failure === null) flushSync(() => open(null));
    if (failure) refuse(failure, 'bloquear o horário');
    return failure === null;
  }

  async function free({ date, windowId }: Block): Promise<boolean> {
    const failure = await send('DELETE', date, windowId, 'Horário liberado.');
    if (failure) refuse(failure, 'liberar o horário');
    return failure === null;
  }

  /** A time that is gone leaves the list and the options. */
  function refuse(failure: ApiFailure, action: string): void {
    if (failure.code !== 'NOT_FOUND') return setRefusal(getFailureMessage(failure, action));
    setRefusal('Este horário não existe mais');
    list.reload();
    formDay.reload();
  }

  return {
    list,
    draft,
    errors,
    refusal,
    isSending,
    formDay,
    options,
    chosen,
    open,
    change,
    submit,
    free,
  };
}

export type BlocksControl = ReturnType<typeof useBlocks>;
