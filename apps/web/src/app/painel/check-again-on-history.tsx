'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Back and forward show the copy of the page that the browser kept, without asking the server. This
 * asks again, so an ended session or a new role takes effect. It stays in the layout: a page is
 * replaced during the event, and its listener would be removed before it ran.
 */
export function CheckAgainOnHistory() {
  const router = useRouter();
  useEffect(() => {
    // Later, because going back cancels a refresh that started before it.
    const refresh = () => setTimeout(() => router.refresh());
    window.addEventListener('popstate', refresh);
    return () => window.removeEventListener('popstate', refresh);
  }, [router]);
  return null;
}
