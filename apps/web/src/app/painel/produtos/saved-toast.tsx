'use client';

import { useEffect, useState } from 'react';
import { Toast } from '../../../components/toast/toast';
import { takeNotice } from './saved-notice';

/** Says on the list what happened on the form. */
export function SavedToast() {
  const [message, setMessage] = useState<string>();

  // After the region is in the page, so that screen readers announce what enters it.
  useEffect(() => {
    const timer = setTimeout(() => setMessage(takeNotice()));
    return () => clearTimeout(timer);
  }, []);

  return (
    <Toast
      toast={message ? { id: message, message } : null}
      onDismiss={() => setMessage(undefined)}
    />
  );
}
