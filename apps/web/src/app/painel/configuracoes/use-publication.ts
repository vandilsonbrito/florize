'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { getRefusedFieldMessage, listCardItems, needsGeneralMessage } from './publication-messages';

/**
 * Publishes and unpublishes the store. The status is always the one of the server, which changes
 * with another tab and with the back button, so no copy of it is kept here.
 */
export function usePublication(isPublished: boolean) {
  const router = useRouter();
  // The button stays busy until the page arrives with the new status.
  const [isRefreshing, startRefresh] = useTransition();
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
    startRefresh(() => router.refresh());
  }

  return {
    isSending: isSending || isRefreshing,
    toggle,
    clear: () => setFailure(null),
    message:
      failure && needsGeneralMessage(failure) ? getFailureMessage(failure, action) : undefined,
    cardItems: listCardItems('publish', failure),
    getFieldError: (name: string) => getRefusedFieldMessage('publish', failure, name),
  };
}
