'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { flushSync } from 'react-dom';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { ConfirmDialog } from '../../../components/confirm-dialog/confirm-dialog';
import { sendToApi } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import type { Member } from './team';
import { focusTeamTitle } from './team-header';
import { useNotify } from './team-notices';

export function RemoveMember({ userId, name }: Pick<Member, 'userId' | 'name'>) {
  const router = useRouter();
  const notify = useNotify();
  const [, startRefresh] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState<string>();

  async function remove(): Promise<void> {
    setIsSending(true);
    setMessage(undefined);
    notify(null);
    const failure = await sendToApi('DELETE', `/api/v1/team/members/${userId}`);
    setIsSending(false);
    if (failure) return setMessage(getFailureMessage(failure, 'remover a pessoa'));
    // Closed first: while open, nothing outside the dialog can take the focus.
    flushSync(() => setIsOpen(false));
    // The button that had it leaves the page with the row.
    focusTeamTitle();
    startRefresh(() => router.refresh());
  }

  const open = () => {
    setMessage(undefined);
    setIsOpen(true);
  };

  return (
    <>
      <Button variant="danger-outline" onClick={open}>
        Remover
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={`Remover ${name}?`}
        confirmLabel="Remover acesso"
        cancelLabel="Não remover agora"
        confirmVariant="danger"
        saving={isSending}
        onConfirm={() => void remove()}
        onCancel={() => setIsOpen(false)}
      >
        <p>Essa pessoa perde o acesso à loja na hora.</p>
        {message && <Alert tone="error" title={message} />}
      </ConfirmDialog>
    </>
  );
}
