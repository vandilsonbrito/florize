'use client';

import { LoadError } from './load-error';

/** The store itself did not load: the layout of `[slug]` is not caught by the error page inside it. */
export default function StoreError({ retry }: { retry: () => void }) {
  const title = 'Não foi possível carregar a loja';

  return (
    <>
      {/* The layout that names the tab is the one that failed. */}
      <title>{title}</title>
      <LoadError title={title} retry={retry} />
    </>
  );
}
