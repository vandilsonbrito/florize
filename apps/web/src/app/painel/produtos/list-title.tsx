'use client';

import { useEffect, useRef } from 'react';
import { isTitleFocusWaiting } from './saved-notice';

export const TITLE_ID = 'products-title';

/** The title of the list takes the focus when what had it left the page. */
export function ListTitle() {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isTitleFocusWaiting()) title.current?.focus();
  }, []);

  return (
    <h1 ref={title} id={TITLE_ID} tabIndex={-1}>
      Produtos
    </h1>
  );
}
