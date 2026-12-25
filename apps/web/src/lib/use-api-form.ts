'use client';

import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from './api-client';
import { getFailureMessage, getFieldMessage } from './error-messages';

interface ApiFormOptions {
  /** Where the values go, by `POST`. The name of each field is its name in the api. */
  path: string;
  /** Opens when the api accepts the values. Without it, the form stays, with `isSent`. */
  nextPage?: string;
  /** Completes "Não foi possível … agora." */
  action: string;
  /** The form leaves the history, so that the back button does not bring it back. */
  replacesPage?: boolean;
  /** Refusals that say the page is old. It is loaded again, and shows how things are. */
  outdatedPageCodes?: string[];
}

/** Sends a form to the api. The fields keep what the person typed, whatever the answer is. */
export function useApiForm({
  path,
  nextPage,
  action,
  replacesPage = false,
  outdatedPageCodes = [],
}: ApiFormOptions) {
  const form = useRef<HTMLFormElement>(null);
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [isSent, setIsSent] = useState(false);

  // Safari does not focus a clicked button, so the focus cannot depend on where it was.
  useEffect(() => {
    if (failure) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failure]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!isSending) void send(Object.fromEntries(new FormData(event.currentTarget)));
  }

  async function send(values: object): Promise<void> {
    setIsSending(true);
    setFailure(null);
    setIsSent(false);
    const newFailure = await sendToApi('POST', path, values);
    // A full load: nothing that was in memory before the session stays there.
    if (!newFailure) return accept();
    if (outdatedPageCodes.includes(newFailure.code)) return window.location.reload();
    setFailure(newFailure);
    setIsSending(false);
  }

  function accept(): void {
    if (nextPage === undefined) {
      setIsSending(false);
      setIsSent(true);
    } else if (replacesPage) window.location.replace(nextPage);
    else window.location.assign(nextPage);
  }

  const getFieldCode = (name: string) => failure?.fields.find(({ path }) => path === name)?.code;

  return {
    form,
    isSending,
    isSent,
    failure,
    /** What is wrong with the form as a whole. The errors of the fields appear in each one. */
    message: failure?.fields.length === 0 ? getFailureMessage(failure, action) : undefined,
    submit,
    getFieldCode,
    getFieldError(name: string): string | undefined {
      const code = getFieldCode(name);
      return code && getFieldMessage(name, code);
    },
  };
}
