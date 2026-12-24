'use client';

import { useEffect, useRef } from 'react';

/** Tells the tests that the page already answers. A click before this moment would be lost. */
export function HydrationMark() {
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    mark.current?.setAttribute('data-hydrated', '');
  }, []);

  return <span ref={mark} hidden />;
}
