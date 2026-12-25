'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage, getFieldMessage } from '../../../lib/error-messages';
import { useNotify } from './team-notices';

// The list on the screen does not have what made the api refuse.
const OLD_LIST_CODES = ['ALREADY_IN_TEAM', 'INVITATION_OPEN'];

export function useInvite(onSent: () => void) {
  const router = useRouter();
  const notify = useNotify();
  const form = useRef<HTMLFormElement>(null);
  // The button stays busy until the page arrives with the new invitation.
  const [isRefreshing, startRefresh] = useTransition();
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const fieldCode = failure?.fields.find(({ path }) => path === 'email')?.code;

  useEffect(() => {
    if (failure) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failure]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSending || isRefreshing) return;
    void send(new FormData(event.currentTarget).get('email'));
  }

  async function send(email: FormDataEntryValue | null): Promise<void> {
    setIsSending(true);
    setFailure(null);
    notify(null);
    const newFailure = await sendToApi('POST', '/api/v1/team/invitations', { email });
    setIsSending(false);
    if (newFailure) return refuse(newFailure);
    startRefresh(() => {
      router.refresh();
      onSent();
    });
  }

  function refuse(newFailure: ApiFailure): void {
    setFailure(newFailure);
    if (OLD_LIST_CODES.includes(newFailure.code)) router.refresh();
  }

  return {
    form,
    isSending: isSending || isRefreshing,
    submit,
    fieldError: fieldCode && getFieldMessage('email', fieldCode),
    message: failure && !fieldCode ? getFailureMessage(failure, 'enviar o convite') : undefined,
  };
}
