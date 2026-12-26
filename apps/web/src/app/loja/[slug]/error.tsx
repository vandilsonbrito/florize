'use client';

import { LoadError } from '../load-error';

/** The arrangements did not load. */
export default function StorefrontError({ retry }: { retry: () => void }) {
  return <LoadError title="Não foi possível carregar os arranjos" retry={retry} />;
}
