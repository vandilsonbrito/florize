'use client';

import { LoadError } from './load-error';

/** The store itself did not load: the layout of `[slug]` is not caught by the error page inside it. */
export default function StoreError({ retry }: { retry: () => void }) {
  return <LoadError title="Não foi possível carregar a loja" retry={retry} />;
}
