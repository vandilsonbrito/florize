'use client';

import { useState } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { getWeekday } from './format-date';
import { getDayPath, type Day, type DayWindow } from './schedule';
import { formatWindow } from '../../../lib/date-texts';
import { isCapacity, WEEKDAYS } from './week-rows';

export interface DayRefusal {
  date: string;
  windowId: string;
  title: string;
  text?: string;
  /** The number typed is what has to be fixed. */
  isInvalid?: boolean;
  /** The time that can be blocked instead. */
  blockable?: DayWindow;
}

const INVALID_NUMBER = 'Use um número inteiro de 1 a 99.';

interface DayChangesOptions {
  replace(day: Day): void;
  reload(): void;
  notify(message: string): void;
}

/** The vacancies typed for each time of each date, and what saves them. */
export function useDayChanges({ replace, reload, notify }: DayChangesOptions) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [refusal, setRefusal] = useState<DayRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);

  const getTyped = (date: string, window: DayWindow) =>
    typed[`${date} ${window.id}`] ?? String(window.capacity);

  function type(date: string, windowId: string, capacity: string): void {
    setTyped((current) => ({ ...current, [`${date} ${windowId}`]: capacity }));
    setRefusal(null);
  }

  function forget(date: string, windowId: string): void {
    const key = `${date} ${windowId}`;
    setTyped((current) =>
      Object.fromEntries(Object.entries(current).filter(([other]) => other !== key)),
    );
  }

  async function send(date: string, window: DayWindow, path: string, values?: object) {
    setIsSending(true);
    setRefusal(null);
    const failure = await sendToApi(
      'PUT',
      `${getDayPath(date)}/windows/${path}`,
      values,
      (body) => {
        replace(body as Day);
        forget(date, window.id);
        notify(values ? 'Vagas salvas.' : 'Horário bloqueado.');
      },
    );
    setIsSending(false);
    if (failure) refuse(date, window, failure);
  }

  function refuse(date: string, window: DayWindow, failure: ApiFailure): void {
    setRefusal(describe(date, window, failure));
    // The list on the screen is old.
    if (failure.code !== 'NOT_FOUND') return;
    forget(date, window.id);
    reload();
  }

  function save(date: string, window: DayWindow): void {
    if (isSending) return;
    const capacity = getTyped(date, window);
    if (!isCapacity(capacity)) {
      const refused = { date, windowId: window.id, title: INVALID_NUMBER, isInvalid: true };
      return setRefusal(refused);
    }
    void send(date, window, window.id, { capacity: Number(capacity) });
  }

  function block(date: string, window: DayWindow): void {
    if (!isSending) void send(date, window, `${window.id}/block`);
  }

  return { getTyped, type, save, block, refusal };
}

function describe(date: string, window: DayWindow, failure: ApiFailure): DayRefusal {
  const refused = { date, windowId: window.id };
  if (failure.code === 'CAPACITY_BELOW_RESERVED') {
    const reserved = Number(failure.details?.reservedUnits);
    const taken = reserved === 1 ? '1 arranjo reservado' : `${reserved} arranjos reservados`;
    return {
      ...refused,
      title: 'A capacidade ficou menor que o já reservado',
      text:
        `${nameDay(date)}, ${formatWindow(window.startsAt, window.endsAt)}, já tem ${taken}. ` +
        'Mantenha pelo menos esse número. Para não receber novos pedidos, bloqueie o horário.',
      isInvalid: true,
      blockable: window,
    };
  }
  if (failure.code === 'NOT_FOUND') return { ...refused, title: 'Este horário não existe mais' };
  return { ...refused, title: getFailureMessage(failure, 'salvar as vagas') };
}

/** As in "Sexta". */
function nameDay(date: string): string {
  const name = WEEKDAYS.find(({ id }) => id === getWeekday(date))!.accessibleLabel;
  return name[0]!.toUpperCase() + name.slice(1);
}
