'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Toast } from '../../../components/toast/toast';

export interface Notice {
  /** `done` leaves by itself. `refused` stays until another action. */
  kind: 'done' | 'refused';
  message: string;
}

const NotifyContext = createContext<(notice: Notice | null) => void>(() => {});

/** Says what happened to a row. It is above the rows, because the row may leave the page. */
export function useNotify() {
  return useContext(NotifyContext);
}

export function TeamNotices({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(Notice & { id: string }) | null>(null);
  // Another id starts the time of the toast again.
  const notify = (next: Notice | null) =>
    setNotice(next && { ...next, id: String(performance.now()) });

  return (
    <NotifyContext value={notify}>
      {notice?.kind === 'refused' && <Alert tone="error" title={notice.message} />}
      {children}
      <Toast toast={notice?.kind === 'done' ? notice : null} onDismiss={() => setNotice(null)} />
    </NotifyContext>
  );
}
