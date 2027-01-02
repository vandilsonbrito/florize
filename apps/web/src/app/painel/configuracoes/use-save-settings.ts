'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { getRefusedFieldMessage, listCardItems, needsGeneralMessage } from './publication-messages';
import { fillForm, readFormValues, type StoreSettings } from './store-settings';

/** Saves the form of the settings. The fields keep what was typed when the api refuses it. */
export function useSaveSettings(slug: string) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const savedSlug = useRef(slug);
  const [isAskingAboutAddress, setIsAskingAboutAddress] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [toast, setToast] = useState<{ id: string; message: string } | null>(null);

  // Another tab can change the address, and the page learns it when it is drawn again.
  useEffect(() => {
    savedSlug.current = slug;
  }, [slug]);

  // Safari does not focus a clicked button, so the focus cannot depend on where it was.
  useEffect(() => {
    // The first field or logo with an error or, when there is none, the way to the delivery areas.
    // Of a group of radios, only the chosen one.
    const invalid = '[aria-invalid="true"]:not([type="radio"]:not(:checked))';
    const selector = `${invalid}, [data-refused] button, a[href="/painel/areas"]`;
    if (failure) form.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [failure]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSaving) return;
    if (readFormValues(event.currentTarget).slug !== savedSlug.current) {
      return setIsAskingAboutAddress(true);
    }
    void save(event.currentTarget);
  }

  function confirmAddress(): void {
    setIsAskingAboutAddress(false);
    void save(form.current!);
  }

  async function save(element: HTMLFormElement): Promise<void> {
    setIsSaving(true);
    setFailure(null);
    setToast(null);
    const sent = new FormData(element);
    const newFailure = await sendToApi(
      'PUT',
      '/api/v1/store/settings',
      readFormValues(element),
      (body) => {
        const saved = body as StoreSettings;
        savedSlug.current = saved.slug;
        fillForm(element, saved, sent);
      },
    );
    setIsSaving(false);
    if (newFailure) return refuse(newFailure);

    setToast({ id: crypto.randomUUID(), message: 'Alterações salvas.' });
    // Draws the menu again, with the new name, and keeps what is on the screen.
    router.refresh();
  }

  function refuse(newFailure: ApiFailure): void {
    setFailure(newFailure);
    // Only a published store is refused this way, so the status on the screen may be old.
    if (newFailure.fields.some(({ code }) => code === 'REQUIRED_TO_PUBLISH')) router.refresh();
  }

  return {
    form,
    submit,
    isAskingAboutAddress,
    confirmAddress,
    keepAddress: () => setIsAskingAboutAddress(false),
    isSaving,
    toast,
    dismissToast: () => setToast(null),
    clear: () => setFailure(null),
    /** What no field and no item of the card explains. */
    message:
      failure && needsGeneralMessage(failure) ? getFailureMessage(failure, 'salvar') : undefined,
    cardItems: listCardItems('save', failure),
    getFieldError: (name: string) => getRefusedFieldMessage('save', failure, name),
  };
}
