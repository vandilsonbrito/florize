'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { flushSync } from 'react-dom';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { focusTeamTitle } from './team-header';
import { useNotify } from './team-notices';

export function useInvitationActions(id: string) {
  const router = useRouter();
  const notify = useNotify();
  // The buttons stay busy until the page arrives, with the other id of an invitation sent again.
  const [isRefreshing, startRefresh] = useTransition();
  const [isSending, setIsSending] = useState<'resend' | 'cancel' | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState<string>();
  const refresh = () => startRefresh(() => router.refresh());

  async function send(action: 'resend' | 'cancel'): Promise<ApiFailure | null> {
    setIsSending(action);
    setMessage(undefined);
    notify(null);
    const path = `/api/v1/team/invitations/${id}`;
    const failure =
      action === 'resend'
        ? await sendToApi('POST', `${path}/resend`)
        : await sendToApi('DELETE', path);
    setIsSending(null);
    return failure;
  }

  async function resend(): Promise<void> {
    if (isSending || isRefreshing) return;
    const failure = await send('resend');
    if (failure?.code === 'INVITATION_CHANGED') return leaveChanged(failure);
    if (failure) {
      return notify({
        kind: 'refused',
        message: getFailureMessage(failure, 'reenviar o convite'),
      });
    }
    notify({ kind: 'done', message: 'Convite reenviado.' });
    refresh();
  }

  async function cancel(): Promise<void> {
    const failure = await send('cancel');
    if (failure?.code === 'INVITATION_CHANGED') return leaveChanged(failure);
    if (failure) return setMessage(getFailureMessage(failure, 'cancelar o convite'));
    leave();
  }

  /** The row may not be there in the new list. */
  function leaveChanged(failure: ApiFailure): void {
    notify({ kind: 'refused', message: getFailureMessage(failure, 'mudar o convite') });
    leave();
  }

  function leave(): void {
    // Closed first: while open, nothing outside the dialog can take the focus.
    flushSync(() => setIsOpen(false));
    focusTeamTitle();
    refresh();
  }

  return {
    resend,
    cancel,
    isResending: isSending === 'resend' || (isRefreshing && !isOpen),
    isCancelling: isSending === 'cancel',
    isOpen,
    setIsOpen: (open: boolean) => {
      setMessage(undefined);
      setIsOpen(open);
    },
    message,
  };
}
