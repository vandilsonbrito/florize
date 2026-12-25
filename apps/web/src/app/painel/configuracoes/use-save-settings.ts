'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage, getFieldMessage } from '../../../lib/error-messages';
import { getMissingMessage } from './publication-messages';
import { fillForm, readFormValues, type StoreSettings } from './store-settings';

/** Saves the form of the settings. The fields keep what was typed when the api refuses it. */
export function useSaveSettings() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [toast, setToast] = useState<{ id: string; message: string } | null>(null);

  // Safari does not focus a clicked button, so the focus cannot depend on where it was.
  useEffect(() => {
    if (failure) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failure]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!isSaving) void save(event.currentTarget);
  }

  async function save(element: HTMLFormElement): Promise<void> {
    setIsSaving(true);
    setFailure(null);
    setToast(null);
    const newFailure = await sendToApi(
      'PUT',
      '/api/v1/store/settings',
      readFormValues(element),
      (body) => fillForm(element, body as StoreSettings),
    );
    setIsSaving(false);
    if (newFailure) return setFailure(newFailure);

    setToast({ id: crypto.randomUUID(), message: 'Alterações salvas.' });
    // Draws the menu again, with the new name, and keeps what is on the screen.
    router.refresh();
  }

  function getFieldError(name: string): string | undefined {
    const code = failure?.fields.find(({ path }) => path === name)?.code;
    if (!code) return undefined;
    if (code === 'REQUIRED_TO_PUBLISH') return getMissingMessage('save', name);
    return getFieldMessage(name, code);
  }

  return {
    form,
    submit,
    isSaving,
    toast,
    dismissToast: () => setToast(null),
    /** What is wrong with the form as a whole. The errors of the fields appear in each one. */
    message: failure?.fields.length === 0 ? getFailureMessage(failure, 'salvar') : undefined,
    getFieldError,
  };
}
