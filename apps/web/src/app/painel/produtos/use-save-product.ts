'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFieldMessage } from '../../../lib/error-messages';
import type { Product } from './products';
import { readProductForm, type ProductErrors, type ProductValues } from './read-product-form';
import { askForTitleFocus, keepNotice } from './saved-notice';
import type { usePhotoUploads } from './use-photo-uploads';

// The name of each field of the form in the api.
const API_FIELDS = { name: 'name', description: 'description', price: 'priceCents' } as const;

export function useSaveProduct(
  product: Product | undefined,
  uploads: ReturnType<typeof usePhotoUploads>,
) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  // Kept for the next attempt, so that a product sent twice stays one.
  const newId = useRef<string>(undefined);
  // Only what the person chose with the switch.
  const [asked, setAsked] = useState<boolean>();
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  const isAvailable = asked ?? product?.isAvailable ?? true;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSaving || uploads.isSending) return;
    const typed = Object.fromEntries(new FormData(event.currentTarget));
    const read = readProductForm(typed as Parameters<typeof readProductForm>[0]);
    setFailure(null);
    if ('errors' in read) return setErrors(read.errors);
    void save(read.values);
  }

  async function save(values: ProductValues): Promise<void> {
    setIsSaving(true);
    setErrors({});
    const body = {
      ...values,
      // An edit keeps what is stored unless the person chose. A new product says what the screen
      // shows: after a lost answer it may be stored already, off sale for lack of a photo.
      ...((!product || asked !== undefined) && { isAvailable }),
      photoIds: uploads.photos.map(({ photoId }) => photoId),
    };
    let saved: Product | undefined;
    const onBody = (answer: unknown) => (saved = answer as Product);
    const newFailure = product
      ? await sendToApi('PUT', `/api/v1/products/${product.id}`, body, onBody)
      : await sendToApi(
          'POST',
          '/api/v1/products',
          { id: (newId.current ??= crypto.randomUUID()), ...body },
          onBody,
        );
    if (newFailure) return refuse(newFailure);

    if (saved!.photos.length === 0) keepNotice(describeMissingPhoto());
    askForTitleFocus();
    // In the place of the form: going back would open it again, as it was before saving.
    router.replace('/painel/produtos');
  }

  function describeMissingPhoto(): string {
    const hadPhoto = product !== undefined && product.photos.length > 0;
    return `Produto salvo. Ele precisa de uma foto para ${hadPhoto ? 'voltar' : 'ficar'} à venda.`;
  }

  function refuse(newFailure: ApiFailure): void {
    setIsSaving(false);
    setFailure(newFailure);
    const fieldErrors: ProductErrors = {};
    for (const [field, path] of Object.entries(API_FIELDS)) {
      const code = newFailure.fields.find((refused) => refused.path === path)?.code;
      if (code) fieldErrors[field as keyof ProductErrors] = getFieldMessage(path, code);
    }
    setErrors(fieldErrors);
  }

  return {
    form,
    submit,
    isSaving,
    errors,
    failure,
    isAvailable,
    setAvailable: setAsked,
  };
}
