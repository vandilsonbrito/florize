'use client';

import { useState } from 'react';
import styles from './store-frame.module.css';

/** The logo of the store, or its name without one. */
export function StoreLogo({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);

  // The picture may fail before React is listening, and then no error is told.
  function check(image: HTMLImageElement | null) {
    if (image?.complete && image.naturalWidth === 0) setFailed(url);
  }

  if (!url || failed === url) return <span className={styles.name}>{name}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the address comes from the file storage
    <img ref={check} className={styles.logo} src={url} alt={name} onError={() => setFailed(url)} />
  );
}
