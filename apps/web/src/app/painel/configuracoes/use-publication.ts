'use client';

import { useState } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { getRefusedFieldMessage, listCardItems, needsGeneralMessage } from './publication-messages';

/** Publishes and unpublishes the store. The status only changes when the api accepts. */
export function usePublication(initiallyPublished: boolean) {
  const [isPublished, setIsPublished] = useState(initiallyPublished);
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const action = isPublished ? 'despublicar a loja' : 'publicar a loja';

  async function toggle(): Promise<void> {
    setIsSending(true);
    setFailure(null);
    const newFailure = await sendToApi('PUT', '/api/v1/store/publication', {
      isPublished: !isPublished,
    });
    setIsSending(false);
    if (newFailure) return setFailure(newFailure);
    setIsPublished(!isPublished);
  }

  return {
    isPublished,
    isSending,
    toggle,
    clear: () => setFailure(null),
    message:
      failure && needsGeneralMessage(failure) ? getFailureMessage(failure, action) : undefined,
    cardItems: listCardItems('publish', failure),
    getFieldError: (name: string) => getRefusedFieldMessage('publish', failure, name),
  };
}
