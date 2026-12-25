'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Back and forward show the copy of the page that the browser kept, without asking the server. This
 * asks again in the dashboard, so an ended session or a new role takes effect. It stays in the root
 * layout, which is never replaced: who was sent out of the dashboard can go back to it.
 */
export function CheckAgainOnHistory() {
  const router = useRouter();
  useEffect(() => {
    function checkAgain() {
      // Later, because going back cancels a refresh that started before it.
      if (window.location.pathname.startsWith('/painel')) setTimeout(() => router.refresh());
    }
    window.addEventListener('popstate', checkAgain);
    return () => window.removeEventListener('popstate', checkAgain);
  }, [router]);
  return null;
}
