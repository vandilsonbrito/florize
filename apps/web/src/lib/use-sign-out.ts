'use client';

import { useState } from 'react';
import { sendToApi } from './api-client';
import { getFailureMessage } from './error-messages';

/** Ends the session. When that fails the person is still signed in, and must know it. */
export function useSignOut() {
  const [error, setError] = useState<string>();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function send(): Promise<void> {
    setError(undefined);
    setIsSigningOut(true);
    const failure = await sendToApi('DELETE', '/api/v1/session');
    // A full load in the place of this page: the back button finds nothing of the store in memory.
    if (!failure) return window.location.replace('/entrar');
    setError(getFailureMessage(failure, 'sair'));
    setIsSigningOut(false);
  }

  return { signOut: () => void send(), isSigningOut, error };
}
